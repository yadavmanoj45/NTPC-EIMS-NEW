import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/audit/auditLogger";
import { computeStockStatus } from "@/lib/utils/stockStatus";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "transfers", "dispatch")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to dispatch transfers" }, { status: 403 });
    }

    const body = await request.json();
    const { dispatchItems, remarks } = body; // Array<{ transferItemId: string, dispatchQty: number }>

    if (!Array.isArray(dispatchItems) || dispatchItems.length === 0) {
      return NextResponse.json({ success: false, error: "Must specify at least one item to dispatch." }, { status: 400 });
    }

    const targetTransfer = await prisma.transfer.findUnique({
      where: { id: params.id },
      include: {
        items: { include: { item: true } },
      },
    });

    if (!targetTransfer) {
      return NextResponse.json({ success: false, error: "Transfer request not found" }, { status: 404 });
    }

    if (targetTransfer.status !== "APPROVED") {
      return NextResponse.json({
        success: false,
        error: `Cannot dispatch transfer. Current status is '${targetTransfer.status}'. Only APPROVED transfers can be dispatched.`,
      }, { status: 400 });
    }

    // Execute atomic dispatch
    const result = await prisma.$transaction(async (tx) => {
      for (const entry of dispatchItems) {
        const dispatchQty = Number(entry.dispatchQty);
        if (!dispatchQty || isNaN(dispatchQty) || dispatchQty <= 0) continue;

        const trfItem = targetTransfer.items.find((i) => i.id === entry.transferItemId);
        if (!trfItem) {
          throw new Error(`Transfer item ID '${entry.transferItemId}' does not belong to transfer ${targetTransfer.transferNumber}.`);
        }

        if (dispatchQty > trfItem.quantity) {
          throw new Error(`Dispatch quantity (${dispatchQty}) exceeds requested quantity (${trfItem.quantity}) for '${trfItem.item.itemName}'.`);
        }

        // Lock source item FOR UPDATE
        const itemsLocked: Array<{
          id: string;
          quantity: number;
          unit: string;
          itemName: string;
          minimumStock: number;
        }> = await tx.$queryRaw`
          SELECT "id", "quantity", "unit", "itemName", "minimumStock"
          FROM "InventoryItem"
          WHERE "id" = ${trfItem.itemId}
          FOR UPDATE
        `;

        if (!itemsLocked || itemsLocked.length === 0) {
          throw new Error(`Source material '${trfItem.item.itemName}' not found.`);
        }

        const sourceItem = itemsLocked[0];
        const balanceBefore = Number(sourceItem.quantity);

        if (dispatchQty > balanceBefore) {
          throw new Error(
            `INSUFFICIENT STOCK: Requested dispatch quantity (${dispatchQty} ${sourceItem.unit}) exceeds available source stock (${balanceBefore} ${sourceItem.unit}) for '${sourceItem.itemName}'.`
          );
        }

        const balanceAfter = balanceBefore - dispatchQty;
        const newStatus = computeStockStatus(balanceAfter);

        // Atomic deduction from source location
        const affected = await tx.$executeRaw`
          UPDATE "InventoryItem"
          SET "quantity" = "quantity" - ${dispatchQty},
              "status" = ${newStatus},
              "updatedBy" = ${session.name},
              "updatedAt" = NOW()
          WHERE "id" = ${trfItem.itemId} AND "quantity" >= ${dispatchQty}
        `;

        if (affected === 0) {
          throw new Error(`Stock for '${sourceItem.itemName}' modified by another transaction.`);
        }

        // Update TransferItem dispatchedQty
        await tx.transferItem.update({
          where: { id: trfItem.id },
          data: { dispatchedQty: dispatchQty },
        });

        // Record OUT stock transaction at source
        await tx.stockTransaction.create({
          data: {
            itemId: trfItem.itemId,
            transactionType: "OUT",
            quantity: dispatchQty,
            balanceBefore,
            balanceAfter,
            referenceNumber: targetTransfer.transferNumber,
            issuedTo: `In Transit to ${targetTransfer.destinationLocation}`,
            department: "Material Transfer",
            purpose: `Transfer dispatch from ${targetTransfer.sourceLocation} to ${targetTransfer.destinationLocation}`,
            remarks: remarks || null,
            createdBy: session.name,
            transferId: targetTransfer.id,
          },
        });
      }

      const updated = await tx.transfer.update({
        where: { id: targetTransfer.id },
        data: {
          status: "IN_TRANSIT",
          dispatchedBy: session.name,
          dispatchedAt: new Date(),
        },
        include: { items: { include: { item: true } } },
      });

      await tx.notification.create({
        data: {
          title: `Material In Transit: ${targetTransfer.transferNumber}`,
          message: `Transfer ${targetTransfer.transferNumber} dispatched from ${targetTransfer.sourceLocation} to ${targetTransfer.destinationLocation} by ${session.name}. Awaiting receipt.`,
          type: "STOCK_EVENT",
          entity: "Transfer",
          entityId: targetTransfer.id,
        },
      });

      return updated;
    });

    await logAudit({
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "TRANSFER_DISPATCHED",
      entity: "Transfer",
      entityId: targetTransfer.id,
      newValue: { transferNumber: targetTransfer.transferNumber, dispatchedBy: session.name },
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to dispatch transfer" }, { status: 500 });
  }
}
