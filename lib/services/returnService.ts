import { prisma } from "@/lib/db/prisma";
import { generateDocumentNumber } from "@/lib/services/sequenceService";
import { logAudit } from "@/lib/audit/auditLogger";
import { computeStockStatus } from "@/lib/utils/stockStatus";

export interface CreateReturnPayload {
  itemId: string;
  quantity: number;
  department: string;
  condition?: "GOOD" | "DAMAGED" | "DEFECTIVE" | "NEEDS_REPAIR";
  remarks?: string;
}

export async function createMaterialReturn(
  payload: CreateReturnPayload,
  userSession: { userId?: string; name: string; role?: string }
) {
  if (!payload.itemId) {
    throw new Error("Material item is required.");
  }

  const qty = Number(payload.quantity);
  if (!qty || isNaN(qty) || qty <= 0) {
    throw new Error("Returned quantity must be a positive number.");
  }

  if (!payload.department || !payload.department.trim()) {
    throw new Error("Department is required for material return.");
  }

  const item = await prisma.inventoryItem.findUnique({
    where: { id: payload.itemId },
  });

  if (!item) {
    throw new Error(`Material with ID '${payload.itemId}' not found.`);
  }

  const returnNumber = await generateDocumentNumber("RET");
  const condition = payload.condition || "GOOD";

  const materialReturn = await prisma.$transaction(async (tx) => {
    const created = await tx.materialReturn.create({
      data: {
        returnNumber,
        itemId: item.id,
        quantity: qty,
        returnedBy: userSession.name,
        department: payload.department.trim(),
        condition,
        status: "PENDING_INSPECTION",
        remarks: payload.remarks || null,
      },
      include: {
        item: true,
      },
    });

    // Create notification for store managers and admins
    const managers = await tx.user.findMany({
      where: { role: { in: ["ADMIN", "STORE_MANAGER"] } },
      select: { id: true },
    });

    for (const mgr of managers) {
      await tx.notification.create({
        data: {
          userId: mgr.id,
          title: `Material Return Logged: ${returnNumber}`,
          message: `${qty} ${item.unit} of ${item.itemName} returned by ${userSession.name} (${payload.department}). Inspection pending.`,
          type: "PENDING_APPROVAL",
          entity: "MaterialReturn",
          entityId: created.id,
        },
      });
    }

    return created;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "MATERIAL_RETURN_CREATED",
    entity: "MaterialReturn",
    entityId: materialReturn.id,
    newValue: {
      returnNumber: materialReturn.returnNumber,
      itemCode: item.itemCode,
      quantity: qty,
      condition,
      department: payload.department,
    },
  });

  return materialReturn;
}

export interface VerifyReturnPayload {
  action: "RETURN_TO_STOCK" | "SCRAP" | "REJECT";
  remarks?: string;
}

export async function verifyMaterialReturn(
  returnId: string,
  payload: VerifyReturnPayload,
  userSession: { userId?: string; name: string; role?: string }
) {
  const result = await prisma.$transaction(async (tx) => {
    // 1. Fetch return log
    const ret = await tx.materialReturn.findUnique({
      where: { id: returnId },
      include: { item: true },
    });

    if (!ret) {
      throw new Error(`Material Return record '${returnId}' not found.`);
    }

    if (ret.status !== "PENDING_INSPECTION") {
      throw new Error(`Return record '${ret.returnNumber}' is already processed (${ret.status}).`);
    }

    // Self-verification protection
    if (ret.returnedBy === userSession.name && userSession.role !== "ADMIN") {
      throw new Error("Self-verification protection: You cannot inspect or sign-off a material return logged by yourself.");
    }

    const { action, remarks } = payload;
    let newStatus = "PENDING_INSPECTION";
    let stockTx = null;

    if (action === "RETURN_TO_STOCK") {
      newStatus = "RETURNED_TO_STOCK";

      // Lock target InventoryItem row FOR UPDATE
      const rows: Array<{
        id: string;
        itemCode: string;
        quantity: number;
        minimumStock: number;
        unit: string;
        itemName: string;
        status: string;
      }> = await tx.$queryRaw`
        SELECT "id", "itemCode", "quantity", "minimumStock", "unit", "itemName", "status"
        FROM "InventoryItem"
        WHERE "id" = ${ret.itemId}
        FOR UPDATE
      `;

      if (!rows || rows.length === 0) {
        throw new Error(`Inventory item '${ret.itemId}' not found in database.`);
      }

      const item = rows[0];
      const liveQty = Number(item.quantity);
      const returnQty = Number(ret.quantity);
      const newQty = Number((liveQty + returnQty).toFixed(4));

      const itemStatus = computeStockStatus(newQty);

      // Update inventory item quantity
      await tx.inventoryItem.update({
        where: { id: item.id },
        data: {
          quantity: newQty,
          status: itemStatus,
          updatedBy: userSession.name,
          updatedAt: new Date(),
        },
      });

      // Create StockTransaction ledger record
      stockTx = await tx.stockTransaction.create({
        data: {
          itemId: item.id,
          transactionType: "IN",
          quantity: returnQty,
          balanceBefore: liveQty,
          balanceAfter: newQty,
          referenceNumber: ret.returnNumber,
          remarks: remarks || `Returned to stock after inspection (${ret.condition}) - Ref: ${ret.returnNumber}`,
          createdBy: userSession.name,
          returnId: ret.id,
        },
      });
    } else if (action === "SCRAP") {
      newStatus = "SCRAPPED";
    } else if (action === "REJECT") {
      newStatus = "REJECTED";
    } else {
      throw new Error(`Invalid return inspection action: ${action}`);
    }

    const updatedReturn = await tx.materialReturn.update({
      where: { id: ret.id },
      data: {
        status: newStatus,
        verifiedBy: userSession.name,
        verifiedAt: new Date(),
        remarks: remarks || ret.remarks || null,
        stockTransactionId: stockTx ? stockTx.id : null,
      },
      include: {
        item: true,
        stockTransaction: true,
      },
    });

    return updatedReturn;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: `MATERIAL_RETURN_${payload.action}`,
    entity: "MaterialReturn",
    entityId: result.id,
    newValue: {
      returnNumber: result.returnNumber,
      status: result.status,
      verifiedBy: userSession.name,
    },
  });

  return result;
}
