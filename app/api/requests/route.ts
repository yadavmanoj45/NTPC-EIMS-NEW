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

    if (!hasPermission(session.role, "requests", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to view material requests" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    // Scoping: Non-management users only see their own requests unless operator/approver
    const isApproverOrAdmin = session.role === "ADMIN" || session.role === "STORE_MANAGER";
    const whereClause: any = {};

    if (!isApproverOrAdmin) {
      whereClause.requesterId = session.userId;
    }

    if (statusFilter && statusFilter !== "ALL") {
      whereClause.status = statusFilter;
    }

    const requests = await prisma.materialRequest.findMany({
      where: whereClause,
      include: {
        requester: {
          select: { id: true, name: true, employeeId: true, department: true },
        },
        items: {
          include: {
            item: {
              select: { id: true, itemCode: true, itemName: true, unit: true, quantity: true, location: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: requests });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch material requests" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "requests", "create")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to create material requests" }, { status: 403 });
    }

    const body = await request.json();
    const { items, location, purpose, priority = "MEDIUM" } = body;

    if (!location || !location.trim()) {
      return NextResponse.json({ success: false, error: "Location is required for material request" }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: "Material request must contain at least one line item" }, { status: 400 });
    }

    // Validate line items
    for (const line of items) {
      const qty = Number(line.requestedQty);
      if (!qty || isNaN(qty) || !isFinite(qty) || qty <= 0) {
        return NextResponse.json({ success: false, error: `Invalid requested quantity (${line.requestedQty}). Must be a positive number.` }, { status: 400 });
      }

      if (!line.itemId) {
        return NextResponse.json({ success: false, error: "Invalid request item. Item ID is required." }, { status: 400 });
      }

      const existingItem = await prisma.inventoryItem.findUnique({
        where: { id: line.itemId },
      });

      if (!existingItem) {
        return NextResponse.json({ success: false, error: `Material item with ID '${line.itemId}' not found.` }, { status: 404 });
      }
    }

    // Generate atomic sequence number REQ-2026-000001
    const requestNumber = await generateDocumentNumber("REQ");

    const createdRequest = await prisma.$transaction(async (tx) => {
      const req = await tx.materialRequest.create({
        data: {
          requestNumber,
          requesterId: session.userId,
          department: session.department || "General",
          location,
          purpose: purpose || null,
          priority,
          status: "PENDING", // PENDING approval
          items: {
            create: items.map((line: any) => ({
              itemId: line.itemId,
              requestedQty: Number(line.requestedQty),
              remarks: line.remarks || null,
            })),
          },
        },
        include: {
          items: {
            include: { item: true },
          },
        },
      });

      // Broadcast notification to Store Managers & Admins
      await tx.notification.create({
        data: {
          title: `New Material Request: ${requestNumber}`,
          message: `Material Request ${requestNumber} submitted by ${session.name} (${session.department}). Location: ${location}.`,
          type: "PENDING_APPROVAL",
          entity: "MaterialRequest",
          entityId: req.id,
        },
      });

      return req;
    });

    await logAudit({
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "REQUEST_SUBMITTED",
      entity: "MaterialRequest",
      entityId: createdRequest.id,
      newValue: {
        requestNumber: createdRequest.requestNumber,
        itemCount: createdRequest.items.length,
        location,
        priority,
      },
    });

    return NextResponse.json({ success: true, data: createdRequest }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create material request" }, { status: 500 });
  }
}
