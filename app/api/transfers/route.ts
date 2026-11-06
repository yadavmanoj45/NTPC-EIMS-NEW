import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { generateDocumentNumber } from "@/lib/services/sequenceService";
import { logAudit } from "@/lib/audit/auditLogger";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "transfers", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to view transfers" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    const whereClause: any = {};
    if (statusFilter && statusFilter !== "ALL") {
      whereClause.status = statusFilter;
    }

    const transfers = await prisma.transfer.findMany({
      where: whereClause,
      include: {
        items: {
          include: {
            item: {
              select: { id: true, itemCode: true, itemName: true, unit: true, quantity: true, location: true },
            },
          },
        },
        transactions: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: transfers });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch transfers" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "transfers", "create")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to create transfer requests" }, { status: 403 });
    }

    const body = await request.json();
    const { sourceLocation, destinationLocation, items, remarks } = body;

    if (!sourceLocation || !destinationLocation) {
      return NextResponse.json({ success: false, error: "Source and Destination locations are both required." }, { status: 400 });
    }

    if (sourceLocation.trim().toLowerCase() === destinationLocation.trim().toLowerCase()) {
      return NextResponse.json({ success: false, error: "Source and Destination locations must be different." }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: "Transfer request must contain at least one line item." }, { status: 400 });
    }

    // Server-side validation of line items
    for (const line of items) {
      const qty = Number(line.quantity);
      if (!qty || isNaN(qty) || !isFinite(qty) || qty <= 0) {
        return NextResponse.json({ success: false, error: `Invalid transfer quantity (${line.quantity}). Must be a positive number.` }, { status: 400 });
      }

      const existingItem = await prisma.inventoryItem.findUnique({
        where: { id: line.itemId },
      });

      if (!existingItem) {
        return NextResponse.json({ success: false, error: `Material item '${line.itemId}' not found.` }, { status: 404 });
      }

      if (existingItem.quantity < qty) {
        return NextResponse.json({
          success: false,
          error: `Insufficient stock at source location '${sourceLocation}' for '${existingItem.itemName}'. Available: ${existingItem.quantity} ${existingItem.unit}, Requested: ${qty} ${existingItem.unit}.`,
        }, { status: 400 });
      }
    }

    // Generate atomic TRF-2026-000001
    const transferNumber = await generateDocumentNumber("TRF");

    const createdTransfer = await prisma.$transaction(async (tx) => {
      const trf = await tx.transfer.create({
        data: {
          transferNumber,
          sourceLocation: sourceLocation.trim(),
          destinationLocation: destinationLocation.trim(),
          status: "PENDING",
          requestedBy: session.name,
          remarks: remarks || null,
          items: {
            create: items.map((line: any) => ({
              itemId: line.itemId,
              quantity: Number(line.quantity),
              remarks: line.remarks || null,
            })),
          },
        },
        include: {
          items: { include: { item: true } },
        },
      });

      await tx.notification.create({
        data: {
          title: `New Material Transfer: ${transferNumber}`,
          message: `Transfer ${transferNumber} requested by ${session.name} from ${sourceLocation} to ${destinationLocation}.`,
          type: "PENDING_APPROVAL",
          entity: "Transfer",
          entityId: trf.id,
        },
      });

      return trf;
    });

    await logAudit({
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "TRANSFER_CREATED",
      entity: "Transfer",
      entityId: createdTransfer.id,
      newValue: {
        transferNumber: createdTransfer.transferNumber,
        sourceLocation,
        destinationLocation,
        itemCount: createdTransfer.items.length,
      },
    });

    return NextResponse.json({ success: true, data: createdTransfer }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create transfer request" }, { status: 500 });
  }
}
