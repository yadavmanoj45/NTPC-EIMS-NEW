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

    if (!hasPermission(session.role, "stock", "create") && !hasPermission(session.role, "requests", "approve")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to issue material" }, { status: 403 });
    }

    const body = await request.json();
    const { issueItems, remarks } = body; // issueItems: Array<{ reqItemId: string, issueQty: number }>

    if (!Array.isArray(issueItems) || issueItems.length === 0) {
      return NextResponse.json({ success: false, error: "Must specify at least one item to issue." }, { status: 400 });
    }

    const targetRequest = await prisma.materialRequest.findUnique({
      where: { id: params.id },
      include: {
        requester: true,
        items: {
          include: { item: true },
        },
      },
    });

    if (!targetRequest) {
      return NextResponse.json({ success: false, error: "Material request not found" }, { status: 404 });
    }

    // State machine check
    if (targetRequest.status !== "APPROVED" && targetRequest.status !== "PARTIALLY_ISSUED") {
      return NextResponse.json({
        success: false,
        error: `Cannot issue material. Request status is '${targetRequest.status}'. Only APPROVED or PARTIALLY_ISSUED requests can be issued.`,
      }, { status: 400 });
    }

    // Execute atomic material issue transaction
    const result = await prisma.$transaction(async (tx) => {
      const createdTransactions: string[] = [];

      for (const issueEntry of issueItems) {
        const issueQty = Number(issueEntry.issueQty);
        if (!issueQty || isNaN(issueQty) || issueQty <= 0) {
          continue; // Skip 0 or empty issue entries
        }

        const reqItem = targetRequest.items.find((i) => i.id === issueEntry.reqItemId);
        if (!reqItem) {
          throw new Error(`Request item ID '${issueEntry.reqItemId}' does not belong to request ${targetRequest.requestNumber}.`);
        }

        const approvedCapacity = reqItem.approvedQty ?? reqItem.requestedQty;
        const remainingQty = approvedCapacity - reqItem.issuedQty;

        if (issueQty > remainingQty) {
          throw new Error(
            `Issue quantity (${issueQty} ${reqItem.item.unit}) exceeds remaining approved quantity (${remainingQty} ${reqItem.item.unit}) for item '${reqItem.item.itemName}'.`
          );
        }

        // 1. Lock item row FOR UPDATE to prevent race conditions
        const itemsLocked: Array<{
          id: string;
          quantity: number;
          minimumStock: number;
          unit: string;
          itemName: string;
        }> = await tx.$queryRaw`
          SELECT "id", "quantity", "minimumStock", "unit", "itemName"
          FROM "InventoryItem"
          WHERE "id" = ${reqItem.itemId}
          FOR UPDATE
        `;

        if (!itemsLocked || itemsLocked.length === 0) {
          throw new Error(`Inventory item '${reqItem.item.itemName}' not found.`);
        }

        const currentStockItem = itemsLocked[0];
        const balanceBefore = Number(currentStockItem.quantity);

        if (issueQty > balanceBefore) {
          throw new Error(
            `INSUFFICIENT STOCK: Requested issue quantity (${issueQty} ${currentStockItem.unit}) exceeds available store stock (${balanceBefore} ${currentStockItem.unit}) for '${currentStockItem.itemName}'.`
          );
        }

        const balanceAfter = balanceBefore - issueQty;
        const newStatus = computeStockStatus(balanceAfter);

        // 2. Execute atomic quantity deduction
        const affectedRows = await tx.$executeRaw`
          UPDATE "InventoryItem"
          SET "quantity" = "quantity" - ${issueQty},
              "status" = ${newStatus},
              "updatedBy" = ${session.name},
              "updatedAt" = NOW()
          WHERE "id" = ${reqItem.itemId} AND "quantity" >= ${issueQty}
        `;

        if (affectedRows === 0) {
          throw new Error(`INSUFFICIENT STOCK: Stock quantity for '${currentStockItem.itemName}' was modified concurrently.`);
        }

        // 3. Update MaterialRequestItem issuedQty
        const updatedIssuedQty = reqItem.issuedQty + issueQty;
        await tx.materialRequestItem.update({
          where: { id: reqItem.id },
          data: { issuedQty: updatedIssuedQty },
        });

        // 4. Record StockTransaction
        const stockTx = await tx.stockTransaction.create({
          data: {
            itemId: reqItem.itemId,
            transactionType: "OUT",
            quantity: issueQty,
            balanceBefore,
            balanceAfter,
            referenceNumber: targetRequest.requestNumber,
            issuedTo: targetRequest.requester.name,
            department: targetRequest.department,
            purpose: targetRequest.purpose || `Issued against Requisition ${targetRequest.requestNumber}`,
            remarks: remarks || issueEntry.remarks || null,
            createdBy: session.name,
            requestId: targetRequest.id,
          },
        });

        createdTransactions.push(stockTx.id);

        // 5. Low stock notification if newStatus is LOW_STOCK
        if (newStatus === "LOW_STOCK") {
          await tx.notification.create({
            data: {
              title: `Low Stock Alert: ${currentStockItem.itemName}`,
              message: `Stock balance for ${currentStockItem.itemName} (${reqItem.item.itemCode}) dropped to ${balanceAfter} ${currentStockItem.unit}.`,
              type: "LOW_STOCK",
              entity: "InventoryItem",
              entityId: reqItem.itemId,
            },
          });
        }
      }

      if (createdTransactions.length === 0) {
        throw new Error("No valid items were issued.");
      }

      // Re-query request items to determine updated overall request status
      const updatedReqItems = await tx.materialRequestItem.findMany({
        where: { requestId: targetRequest.id },
      });

      const allFullyIssued = updatedReqItems.every((i) => {
        const targetCapacity = i.approvedQty ?? i.requestedQty;
        return i.issuedQty >= targetCapacity;
      });

      const finalStatus = allFullyIssued ? "ISSUED" : "PARTIALLY_ISSUED";

      const updatedRequest = await tx.materialRequest.update({
        where: { id: targetRequest.id },
        data: { status: finalStatus },
        include: {
          items: { include: { item: true } },
          requester: { select: { name: true, employeeId: true } },
        },
      });

      // Send Notification to Requester
      await tx.notification.create({
        data: {
          userId: targetRequest.requesterId,
          title: `Material Issued: ${targetRequest.requestNumber}`,
          message: `Material items for Requisition ${targetRequest.requestNumber} have been issued by ${session.name}. Status: ${finalStatus}.`,
          type: "STOCK_EVENT",
          entity: "MaterialRequest",
          entityId: targetRequest.id,
        },
      });

      return { request: updatedRequest, transactionCount: createdTransactions.length };
    });

    await logAudit({
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "MATERIAL_ISSUED",
      entity: "MaterialRequest",
      entityId: targetRequest.id,
      newValue: {
        requestNumber: targetRequest.requestNumber,
        issuedBy: session.name,
        transactionCount: result.transactionCount,
        finalStatus: result.request.status,
      },
    });

    return NextResponse.json({ success: true, data: result.request });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to execute material issue" }, { status: 500 });
  }
}
