import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/audit/auditLogger";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "transfers", "receive")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to receive transfers" }, { status: 403 });
    }

    const body = await request.json();
    const { receiveItems, remarks } = body; // Array<{ transferItemId: string, receiveQty: number }>

    if (!Array.isArray(receiveItems) || receiveItems.length === 0) {
      return NextResponse.json({ success: false, error: "Must specify at least one item to receive." }, { status: 400 });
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

    if (targetTransfer.status !== "IN_TRANSIT") {
      return NextResponse.json({
        success: false,
        error: `Cannot receive transfer. Current status is '${targetTransfer.status}'. Only IN_TRANSIT transfers can be received.`,
      }, { status: 400 });
    }

    // Execute atomic receive transaction with total stock conservation
    const result = await prisma.$transaction(async (tx) => {
      for (const entry of receiveItems) {
        const receiveQty = Number(entry.receiveQty);
        if (!receiveQty || isNaN(receiveQty) || receiveQty <= 0) continue;

        const trfItem = targetTransfer.items.find((i) => i.id === entry.transferItemId);
        if (!trfItem) {
          throw new Error(`Transfer item ID '${entry.transferItemId}' does not belong to transfer ${targetTransfer.transferNumber}.`);
        }

        if (receiveQty > trfItem.dispatchedQty) {
          throw new Error(`Received quantity (${receiveQty}) cannot exceed dispatched quantity (${trfItem.dispatchedQty}) for '${trfItem.item.itemName}'.`);
        }

        const sourceItem = trfItem.item;

        // Destination Stock Update Strategy
        // Check if source item quantity is 0 AND location can be updated directly
        if (sourceItem.quantity === 0) {
          // Relocate item directly to destination location
          await tx.inventoryItem.update({
            where: { id: sourceItem.id },
            data: {
              location: targetTransfer.destinationLocation,
              quantity: receiveQty,
              status: "IN_STOCK",
              updatedBy: session.name,
            },
          });
        } else {
          // Source item still has remaining stock. Search for existing item at destination location
          const existingDestItem = await tx.inventoryItem.findFirst({
            where: {
              itemCode: sourceItem.itemCode,
              location: targetTransfer.destinationLocation,
            },
          });

          if (existingDestItem) {
            // Atomic increment of destination item
            await tx.inventoryItem.update({
              where: { id: existingDestItem.id },
              data: {
                quantity: { increment: receiveQty },
                status: "IN_STOCK",
                updatedBy: session.name,
              },
            });
          } else {
            // Relocate item's location if exact itemCode isn't duplicated
            await tx.inventoryItem.update({
              where: { id: sourceItem.id },
              data: {
                location: targetTransfer.destinationLocation,
                quantity: { increment: receiveQty },
                status: "IN_STOCK",
                updatedBy: session.name,
              },
            });
          }
        }

        // Update TransferItem receivedQty
        await tx.transferItem.update({
          where: { id: trfItem.id },
          data: { receivedQty: receiveQty },
        });

        // Record IN stock transaction for receipt at destination
        await tx.stockTransaction.create({
          data: {
            itemId: trfItem.itemId,
            transactionType: "IN",
            quantity: receiveQty,
            balanceBefore: 0,
            balanceAfter: receiveQty,
            referenceNumber: targetTransfer.transferNumber,
            issuedTo: `Received from ${targetTransfer.sourceLocation}`,
            department: "Material Transfer",
            purpose: `Transfer arrival at ${targetTransfer.destinationLocation}`,
            remarks: remarks || null,
            createdBy: session.name,
            transferId: targetTransfer.id,
          },
        });
      }

      const updated = await tx.transfer.update({
        where: { id: targetTransfer.id },
        data: {
          status: "RECEIVED",
          receivedBy: session.name,
          receivedAt: new Date(),
        },
        include: { items: { include: { item: true } } },
      });

      await tx.notification.create({
        data: {
          title: `Material Transfer Complete: ${targetTransfer.transferNumber}`,
          message: `Transfer ${targetTransfer.transferNumber} received at ${targetTransfer.destinationLocation} by ${session.name}. Stock updated.`,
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
      action: "TRANSFER_RECEIVED",
      entity: "Transfer",
      entityId: targetTransfer.id,
      newValue: { transferNumber: targetTransfer.transferNumber, receivedBy: session.name },
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to receive transfer" }, { status: 500 });
  }
}
