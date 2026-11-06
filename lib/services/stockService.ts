import { prisma } from "@/lib/db/prisma";
import { logAudit } from "@/lib/audit/auditLogger";
import { computeStockStatus } from "@/lib/utils/stockStatus";
import { parseTransactionDate, isFutureDate, getTodayDateString } from "@/lib/utils/dateUtils";

export interface StockInPayload {
  itemCode: string;
  quantity: number;
  materialRegisterSerialNo?: string | null;
  transactionDate?: string | Date | null;
  allowFutureDate?: boolean;
  referenceNumber?: string | null;
  remarks?: string | null;
  requestId?: string | null;
  transferId?: string | null;
  returnId?: string | null;
  verificationId?: string | null;
}

export interface StockOutPayload {
  itemCode: string;
  quantity: number;
  materialRegisterSerialNo?: string | null;
  transactionDate?: string | Date | null;
  allowFutureDate?: boolean;
  referenceNumber?: string | null;
  issuedTo: string;
  department: string;
  purpose?: string | null;
  remarks?: string | null;
  requestId?: string | null;
  transferId?: string | null;
  verificationId?: string | null;
}

export async function processStockIn(
  payload: StockInPayload,
  userSession: { name: string; role?: string; userId?: string }
) {
  const qty = Number(payload.quantity);
  if (!qty || qty <= 0) {
    throw new Error("Received quantity must be a positive number.");
  }

  // Stock IN Date validation (Mandatory)
  if (!payload.transactionDate || (typeof payload.transactionDate === "string" && !payload.transactionDate.trim())) {
    throw new Error("Stock IN Date is required.");
  }
  const rawDate = payload.transactionDate;
  const parsedTransactionDate = parseTransactionDate(rawDate);
  if (!parsedTransactionDate) {
    throw new Error("Stock IN Date is required.");
  }

  if (!payload.allowFutureDate && isFutureDate(rawDate)) {
    throw new Error("Stock IN Date cannot be in the future unless explicitly authorized.");
  }

  const result = await prisma.$transaction(async (tx) => {
    // 1. Lock target row FOR UPDATE to guarantee thread safety
    const items: Array<{
      id: string;
      quantity: number;
      minimumStock: number;
      unit: string;
      itemName: string;
      status: string;
      materialRegisterSerialNo: string | null;
      category: string;
    }> = await tx.$queryRaw`
      SELECT "id", "quantity", "minimumStock", "unit", "itemName", "status", "materialRegisterSerialNo", "category"
      FROM "InventoryItem"
      WHERE "itemCode" = ${payload.itemCode}
      FOR UPDATE
    `;

    if (!items || items.length === 0) {
      throw new Error(`Material with code '${payload.itemCode}' not found.`);
    }

    const item = items[0];
    let effectiveSerial = item.materialRegisterSerialNo ? item.materialRegisterSerialNo.trim() : "";

    // Require authorized completion for legacy items without a serial number before allowing stock operations
    if (!effectiveSerial) {
      const providedSerial = payload.materialRegisterSerialNo ? String(payload.materialRegisterSerialNo).trim() : "";
      if (!providedSerial) {
        throw new Error(
          `Stock operation blocked: Material '${item.itemName}' (${payload.itemCode}) is a legacy record missing a Material Register Serial Number. Please provide the physical Material Register Serial Number to complete the record before processing stock operations.`
        );
      }
      effectiveSerial = providedSerial;
      await tx.inventoryItem.update({
        where: { id: item.id },
        data: { materialRegisterSerialNo: effectiveSerial },
      });
    }

    const balanceBefore = Number(item.quantity);
    const balanceAfter = balanceBefore + qty;

    const newStatus = computeStockStatus(balanceAfter);

    // Prevent accidental duplicate Stock IN transaction (same item, same Material Register Serial Number, same date, same quantity)
    if (effectiveSerial && parsedTransactionDate) {
      const existingDuplicateTx = await tx.stockTransaction.findFirst({
        where: {
          itemId: item.id,
          transactionType: "IN",
          materialRegisterSerialNo: { equals: effectiveSerial, mode: "insensitive" },
          transactionDate: parsedTransactionDate,
          quantity: qty,
        },
      });

      if (existingDuplicateTx) {
        throw new Error(
          `Duplicate Stock IN transaction prevented: A Stock IN of ${qty} ${item.unit} for '${item.itemName}' (${payload.itemCode}) with Material Register Serial Number '${effectiveSerial}' on ${parsedTransactionDate.toISOString().slice(0, 10)} is already recorded in the ledger (Tx Ref: ${existingDuplicateTx.id.slice(0, 8)}). Duplicate receipt entries are not allowed.`
        );
      }
    }

    // 2. Execute atomic quantity addition
    const affectedRows = await tx.$executeRaw`
      UPDATE "InventoryItem"
      SET "quantity" = "quantity" + ${qty},
          "status" = ${newStatus},
          "updatedBy" = ${userSession.name},
          "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `;

    if (affectedRows === 0) {
      throw new Error("Failed to update stock IN balance cleanly.");
    }

    const updatedItem = await tx.inventoryItem.findUnique({
      where: { id: item.id },
    });

    // 3. Create historical stock ledger entry with independent transactionDate
    const transaction = await tx.stockTransaction.create({
      data: {
        itemId: item.id,
        transactionType: "IN",
        quantity: qty,
        balanceBefore,
        balanceAfter,
        referenceNumber: payload.referenceNumber || null,
        remarks: payload.remarks || null,
        createdBy: userSession.name,
        materialRegisterSerialNo: effectiveSerial || null,
        actualTransactionDate: parsedTransactionDate,
        transactionDate: parsedTransactionDate,
        requestId: payload.requestId || null,
        transferId: payload.transferId || null,
        returnId: payload.returnId || null,
        verificationId: payload.verificationId || null,
      },
    });

    return { item: updatedItem, transaction, balanceBefore, balanceAfter };
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_IN",
    entity: "StockTransaction",
    entityId: result.transaction.id,
    newValue: {
      itemCode: payload.itemCode,
      qty,
      balanceBefore: result.balanceBefore,
      balanceAfter: result.balanceAfter,
      transactionDate: parsedTransactionDate,
      ref: payload.referenceNumber,
    },
  });

  return { item: result.item, transaction: result.transaction };
}

export async function processStockOut(
  payload: StockOutPayload,
  userSession: { name: string; role?: string; userId?: string }
) {
  const qty = Number(payload.quantity);
  if (!qty || qty <= 0) {
    throw new Error("Issued quantity must be a positive number.");
  }

  if (!payload.issuedTo || !payload.issuedTo.trim()) {
    throw new Error("ISSUED TO is required for Stock OUT.");
  }

  if (!payload.department || !payload.department.trim()) {
    throw new Error("DEPARTMENT is required for Stock OUT.");
  }

  // Stock OUT Date validation (Mandatory)
  if (!payload.transactionDate || (typeof payload.transactionDate === "string" && !payload.transactionDate.trim())) {
    throw new Error("Stock OUT Date is required.");
  }
  const rawDate = payload.transactionDate;
  const parsedTransactionDate = parseTransactionDate(rawDate);
  if (!parsedTransactionDate) {
    throw new Error("Stock OUT Date is required.");
  }

  if (!payload.allowFutureDate && isFutureDate(rawDate)) {
    throw new Error("Stock OUT Date cannot be in the future unless explicitly authorized.");
  }

  const result = await prisma.$transaction(async (tx) => {
    // 1. Lock row FOR UPDATE to block concurrent mutations
    const items: Array<{
      id: string;
      quantity: number;
      minimumStock: number;
      unit: string;
      itemName: string;
      status: string;
      materialRegisterSerialNo: string | null;
      category: string;
    }> = await tx.$queryRaw`
      SELECT "id", "quantity", "minimumStock", "unit", "itemName", "status", "materialRegisterSerialNo", "category"
      FROM "InventoryItem"
      WHERE "itemCode" = ${payload.itemCode}
      FOR UPDATE
    `;

    if (!items || items.length === 0) {
      throw new Error(`Material with code '${payload.itemCode}' not found.`);
    }

    const item = items[0];
    let effectiveSerial = item.materialRegisterSerialNo ? item.materialRegisterSerialNo.trim() : "";

    // Require authorized completion for legacy items without a serial number before allowing stock issue
    if (!effectiveSerial) {
      const providedSerial = payload.materialRegisterSerialNo ? String(payload.materialRegisterSerialNo).trim() : "";
      if (!providedSerial) {
        throw new Error(
          `Stock operation blocked: Material '${item.itemName}' (${payload.itemCode}) is a legacy record missing a Material Register Serial Number. Please provide the physical Material Register Serial Number to complete the record before issuing stock.`
        );
      }
      effectiveSerial = providedSerial;
      await tx.inventoryItem.update({
        where: { id: item.id },
        data: { materialRegisterSerialNo: effectiveSerial },
      });
    }

    const balanceBefore = Number(item.quantity);

    // 2. Strict stock check
    if (qty > balanceBefore) {
      throw new Error(
        `INSUFFICIENT STOCK: Requested issue quantity (${qty}) exceeds available stock (${balanceBefore} ${item.unit}).`
      );
    }

    const balanceAfter = balanceBefore - qty;

    const newStatus = computeStockStatus(balanceAfter);

    // 3. Atomic conditional update: balance must be >= qty
    const affectedRows = await tx.$executeRaw`
      UPDATE "InventoryItem"
      SET "quantity" = "quantity" - ${qty},
          "status" = ${newStatus},
          "updatedBy" = ${userSession.name},
          "updatedAt" = NOW()
      WHERE "id" = ${item.id} AND "quantity" >= ${qty}
    `;

    if (affectedRows === 0) {
      throw new Error("INSUFFICIENT STOCK: Stock quantity modified by another transaction.");
    }

    const updatedItem = await tx.inventoryItem.findUnique({
      where: { id: item.id },
    });

    // 4. Create ledger transaction entry with independent transactionDate
    const transaction = await tx.stockTransaction.create({
      data: {
        itemId: item.id,
        transactionType: "OUT",
        quantity: qty,
        balanceBefore,
        balanceAfter,
        referenceNumber: payload.referenceNumber || null,
        issuedTo: payload.issuedTo,
        department: payload.department,
        purpose: payload.purpose || null,
        remarks: payload.remarks || null,
        createdBy: userSession.name,
        materialRegisterSerialNo: effectiveSerial || null,
        actualTransactionDate: parsedTransactionDate,
        transactionDate: parsedTransactionDate,
        requestId: payload.requestId || null,
        transferId: payload.transferId || null,
        verificationId: payload.verificationId || null,
      },
    });

    // 5. Trigger Low Stock alert if needed
    if (balanceAfter <= item.minimumStock) {
      await tx.notification.create({
        data: {
          title: `Low Stock Alert: ${item.itemName}`,
          message: `Stock balance for ${item.itemName} (${payload.itemCode}) dropped to ${balanceAfter} ${item.unit} (Min Threshold: ${item.minimumStock}).`,
          type: "LOW_STOCK",
          entity: "InventoryItem",
          entityId: item.id,
        },
      });
    }

    return { item: updatedItem, transaction, balanceBefore, balanceAfter };
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_OUT",
    entity: "StockTransaction",
    entityId: result.transaction.id,
    newValue: {
      itemCode: payload.itemCode,
      qty,
      balanceBefore: result.balanceBefore,
      balanceAfter: result.balanceAfter,
      transactionDate: parsedTransactionDate,
      issuedTo: payload.issuedTo,
      ref: payload.referenceNumber,
    },
  });

  return { item: result.item, transaction: result.transaction };
}
