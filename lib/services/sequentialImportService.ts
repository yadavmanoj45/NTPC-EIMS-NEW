import { prisma } from "@/lib/db/prisma";
import { processStockIn } from "./stockService";
import { createInventoryItem } from "./inventoryService";
import { matchInventoryItem } from "./duplicatePreventionService";
import { validateClassificationPath } from "./masterService";
import { logAudit } from "@/lib/audit/auditLogger";
import { computeStockStatus } from "@/lib/utils/stockStatus";
import { parseTransactionDate } from "@/lib/utils/dateUtils";

export interface ItemValidationResult {
  isValid: boolean;
  errors: string[];
  missingFields: string[];
  status: "READY_TO_POST" | "MISSING_REQUIRED_DATA" | "MATCH_CONFIRMATION_REQUIRED" | "NEEDS_REVIEW";
}

/**
 * Validate every mandatory field for a stock import row
 */
export async function validateImportItemData(item: {
  materialRegisterSerialNo?: string | null;
  itemName?: string | null;
  itemCode?: string | null;
  quantity?: number | null;
  unit?: string | null;
  category?: string | null;
  category1?: string | null;
  category2?: string | null;
  category3?: string | null;
  category4?: string | null;
  category5?: string | null;
  location?: string | null;
  matchStatus?: string | null;
  targetItemId?: string | null;
  isUnclearHandwriting?: boolean;
}): Promise<ItemValidationResult> {
  const errors: string[] = [];
  const missingFields: string[] = [];

  // 0. Material Register Serial Number check (Mandatory)
  const serial = item.materialRegisterSerialNo ? String(item.materialRegisterSerialNo).trim() : "";
  if (!serial) {
    missingFields.push("Material Register Serial Number");
    errors.push("Material Register Serial Number is required. Manual entry required before posting.");
  }

  // 1. Identifiable item check
  const hasItem = (item.itemName && item.itemName.trim()) || (item.itemCode && item.itemCode.trim());
  if (!hasItem) {
    missingFields.push("Item Name / Code");
    errors.push("Material is unidentified. Enter item code or descriptive material name.");
  }

  // 2. Quantity check
  const qty = Number(item.quantity);
  if (!qty || isNaN(qty) || qty <= 0) {
    missingFields.push("Received Quantity");
    errors.push("Received quantity is missing or invalid. Must be a positive number.");
  }

  // 3. Unit check
  if (!item.unit || !item.unit.trim()) {
    missingFields.push("Unit");
    errors.push("Unit of measurement is missing. Select a valid unit (e.g., Numbers, Meters, Sets).");
  } else {
    // Check if unit exists in UnitMaster or matches standard list
    const validUnit = await prisma.unitMaster.findFirst({
      where: {
        OR: [
          { name: { equals: item.unit.trim(), mode: "insensitive" } },
          { symbol: { equals: item.unit.trim(), mode: "insensitive" } },
        ],
      },
    });
    if (!validUnit) {
      errors.push(`Unit '${item.unit}' is not configured in Master Units.`);
    }
  }

  // 4. Location check
  if (!item.location || !item.location.trim()) {
    missingFields.push("Location");
    errors.push("Store location is missing. Specify destination substation/location.");
  }

  // 5. Unclear handwriting / OCR flag
  if (item.isUnclearHandwriting) {
    errors.push("Image text was flagged as low confidence/handwritten. Manual review required.");
  }

  // 6. Existing vs New Item validation
  const isExisting = item.targetItemId || item.matchStatus === "EXACT_CODE" || item.matchStatus === "EXACT_NAME";
  if (!isExisting) {
    // New item requires category classification
    if (!item.category || !item.category.trim()) {
      missingFields.push("Category");
      errors.push("New material requires a valid category classification path.");
    } else {
      const pathValid = await validateClassificationPath({
        category: item.category.trim(),
        category1: item.category1 || null,
        category2: item.category2 || null,
        category3: item.category3 || null,
        category4: item.category4 || null,
        category5: item.category5 || null,
      });
      if (!pathValid.isValid) {
        errors.push(`Invalid Category Classification: ${pathValid.errorMessage || "Unknown category node"}`);
      }
    }
  }

  // Determine overall status
  let status: ItemValidationResult["status"] = "READY_TO_POST";
  if (missingFields.length > 0) {
    status = "MISSING_REQUIRED_DATA";
  } else if (
    item.matchStatus === "AMBIGUOUS" ||
    item.matchStatus === "FUZZY" ||
    item.isUnclearHandwriting
  ) {
    status = "MATCH_CONFIRMATION_REQUIRED";
  } else if (errors.length > 0) {
    status = "NEEDS_REVIEW";
  }

  return {
    isValid: errors.length === 0 && missingFields.length === 0,
    errors,
    missingFields,
    status,
  };
}

/**
 * Idempotently and atomically post a single approved import item
 */
export async function postImportItemTransaction(params: {
  batchId: string;
  itemId: string;
  userSession: { name: string; role?: string; userId?: string };
  confirmNewItem?: boolean;
  transactionDate?: string;
}) {
  const { batchId, itemId, userSession, confirmNewItem, transactionDate } = params;

  // 1. Fetch item and batch
  const importItem = await prisma.stockImportItem.findUnique({
    where: { id: itemId },
    include: { batch: true },
  });

  if (!importItem) {
    throw new Error(`Import item record '${itemId}' not found.`);
  }

  if (importItem.batchId !== batchId) {
    throw new Error("Item does not belong to the specified import batch.");
  }

  // 2. IDEMPOTENCY CHECK: If already posted, return saved result cleanly
  if (importItem.status === "POSTED" && importItem.transactionId) {
    const existingTx = await prisma.stockTransaction.findUnique({
      where: { id: importItem.transactionId },
      include: { item: true },
    });
    return {
      success: true,
      alreadyPosted: true,
      message: `Item #${importItem.rowNumber} has already been posted safely (Idempotency protected).`,
      transaction: existingTx,
      item: existingTx?.item,
      balanceBefore: importItem.balanceBefore,
      balanceAfter: importItem.balanceAfter,
    };
  }

  // 3. Validate item data
  const effectiveSerial = (importItem.verifiedSerialNo || importItem.extractedSerialNo || "")?.trim();

  const valResult = await validateImportItemData({
    materialRegisterSerialNo: effectiveSerial,
    itemName: importItem.verifiedItemName || importItem.extractedItemName,
    itemCode: importItem.verifiedItemCode || importItem.extractedItemCode,
    quantity: importItem.verifiedQty ?? importItem.extractedQty,
    unit: importItem.verifiedUnit || importItem.extractedUnit,
    category: importItem.verifiedCategory || importItem.extractedCategory,
    category1: importItem.verifiedCategory1,
    category2: importItem.verifiedCategory2,
    category3: importItem.verifiedCategory3,
    category4: importItem.verifiedCategory4,
    category5: importItem.verifiedCategory5,
    location: importItem.verifiedLocation || importItem.extractedLocation || "Pagar Substation",
    matchStatus: importItem.matchStatus,
    targetItemId: importItem.targetItemId,
  });

  if (!valResult.isValid) {
    throw new Error(
      `Cannot post Item #${importItem.rowNumber}: ${valResult.errors.join("; ")}`
    );
  }

  const effectiveQty = Number(importItem.verifiedQty ?? importItem.extractedQty);
  const effectiveUnit = (importItem.verifiedUnit || importItem.extractedUnit)!.trim();
  const effectiveLoc = (importItem.verifiedLocation || importItem.extractedLocation || "Pagar Substation").trim();
  const refNum = importItem.referenceNumber || importItem.batch.batchNumber;
  const remarks = importItem.remarks || `Imported via Batch ${importItem.batch.batchNumber} (${importItem.sourceRef || "Manual"})`;

  // 4. Execution via Database Transaction
  const postResult = await prisma.$transaction(async (tx) => {
    let targetInventoryItem: any = null;

    // A. Check if matched to existing item
    if (importItem.targetItemId) {
      targetInventoryItem = await tx.inventoryItem.findUnique({
        where: { id: importItem.targetItemId },
      });
      if (!targetInventoryItem) {
        throw new Error(`Target inventory item ID '${importItem.targetItemId}' no longer exists.`);
      }
    } else if (importItem.verifiedItemCode || importItem.extractedItemCode) {
      const code = (importItem.verifiedItemCode || importItem.extractedItemCode)!.trim();
      targetInventoryItem = await tx.inventoryItem.findFirst({
        where: { itemCode: code, location: effectiveLoc },
      });
    }

    // B. Handle New Master Item Creation if not existing
    if (!targetInventoryItem) {
      if (!confirmNewItem && importItem.matchStatus !== "NEW_ITEM") {
        throw new Error(
          `Item #${importItem.rowNumber} is not linked to an existing inventory master. Confirm new item creation to proceed.`
        );
      }

      // Create new inventory item master record with 0 quantity initially
      const name = (importItem.verifiedItemName || importItem.extractedItemName)!.trim();
      const cat = (importItem.verifiedCategory || importItem.extractedCategory)!.trim();

      const created = await createInventoryItem(
        {
          materialRegisterSerialNo: effectiveSerial,
          itemCode: importItem.verifiedItemCode || undefined,
          itemName: name,
          category: cat,
          category1: importItem.verifiedCategory1 || null,
          category2: importItem.verifiedCategory2 || null,
          category3: importItem.verifiedCategory3 || null,
          category4: importItem.verifiedCategory4 || null,
          category5: importItem.verifiedCategory5 || null,
          quantity: 0, // Master record created with 0 opening stock; receipt posted via processStockIn
          unit: effectiveUnit,
          location: effectiveLoc,
          minimumStock: 0,
          maximumStock: 0,
          specificationSummary: importItem.verifiedSpecs || importItem.extractedSpecs || null,
        },
        userSession
      );

      targetInventoryItem = created;
    } else if (!targetInventoryItem.materialRegisterSerialNo && effectiveSerial) {
      // Complete legacy item missing serial number
      await tx.inventoryItem.update({
        where: { id: targetInventoryItem.id },
        data: { materialRegisterSerialNo: effectiveSerial },
      });
    }

    // C. Unit compatibility check
    if (targetInventoryItem.unit.toLowerCase() !== effectiveUnit.toLowerCase()) {
      throw new Error(
        `Unit incompatibility: Material '${targetInventoryItem.itemName}' uses unit '${targetInventoryItem.unit}', but import row specifies '${effectiveUnit}'.`
      );
    }

    // D. Lock row and execute Stock IN transaction
    const balanceBefore = Number(targetInventoryItem.quantity);
    const balanceAfter = balanceBefore + effectiveQty;

    const newStatus = computeStockStatus(balanceAfter);

    const rawTxDate = transactionDate || new Date().toISOString().slice(0, 10);
    const parsedTxDate = parseTransactionDate(rawTxDate) || new Date();

    // Prevent duplicate Stock IN posting if an identical transaction is already recorded in the ledger
    if (effectiveSerial) {
      const duplicateTx = await tx.stockTransaction.findFirst({
        where: {
          itemId: targetInventoryItem.id,
          transactionType: "IN",
          materialRegisterSerialNo: { equals: effectiveSerial, mode: "insensitive" },
          transactionDate: parsedTxDate,
          quantity: effectiveQty,
        },
      });

      if (duplicateTx) {
        // Mark the staging item as POSTED with reference to the existing transaction
        await tx.stockImportItem.update({
          where: { id: itemId },
          data: {
            status: "POSTED",
            transactionId: duplicateTx.id,
            balanceBefore: duplicateTx.balanceBefore,
            balanceAfter: duplicateTx.balanceAfter,
            remarks: `Matched existing transaction ${duplicateTx.id.slice(0, 8)} (Duplicate prevented)`,
            postedAt: duplicateTx.createdAt,
          },
        });

        return {
          success: true,
          alreadyPosted: true,
          message: `Notice: Stock IN for '${targetInventoryItem.itemName}' with Material Register Serial '${effectiveSerial}' on ${parsedTxDate.toISOString().slice(0, 10)} was already recorded in transaction ${duplicateTx.id.slice(0, 8)}. Duplicate ledger entry prevented.`,
          transaction: duplicateTx,
          item: targetInventoryItem,
          balanceBefore: duplicateTx.balanceBefore,
          balanceAfter: duplicateTx.balanceAfter,
        };
      }
    }

    // Atomic update of quantity
    const updatedItem = await tx.inventoryItem.update({
      where: { id: targetInventoryItem.id },
      data: {
        quantity: { increment: effectiveQty },
        status: newStatus,
        updatedBy: userSession.name,
      },
    });

    // Create StockTransaction record
    const stockTx = await tx.stockTransaction.create({
      data: {
        itemId: targetInventoryItem.id,
        transactionType: "IN",
        quantity: effectiveQty,
        balanceBefore,
        balanceAfter,
        referenceNumber: refNum,
        remarks,
        materialRegisterSerialNo: effectiveSerial || targetInventoryItem.materialRegisterSerialNo || null,
        actualTransactionDate: parsedTxDate,
        transactionDate: parsedTxDate,
        createdBy: userSession.name,
      },
    });

    // Update Import Item to POSTED
    const updatedImportItem = await tx.stockImportItem.update({
      where: { id: itemId },
      data: {
        targetItemId: targetInventoryItem.id,
        verifiedItemCode: targetInventoryItem.itemCode,
        verifiedItemName: targetInventoryItem.itemName,
        status: "POSTED",
        transactionId: stockTx.id,
        balanceBefore,
        balanceAfter,
        postedAt: new Date(),
        errorMessage: null,
      },
    });

    // Update Batch counters
    await tx.stockImportBatch.update({
      where: { id: batchId },
      data: {
        processedRows: { increment: 1 },
        postedRows: { increment: 1 },
        status: "IN_PROGRESS",
      },
    });

    return {
      item: updatedItem,
      transaction: stockTx,
      balanceBefore,
      balanceAfter,
      importItem: updatedImportItem,
    };
  });

  // Log Audit trail
  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "IMPORT_STOCK_IN",
    entity: "StockTransaction",
    entityId: postResult.transaction.id,
    newValue: {
      batchId,
      batchNumber: importItem.batch.batchNumber,
      itemRow: importItem.rowNumber,
      itemCode: postResult.item.itemCode,
      qtyReceived: effectiveQty,
      balanceBefore: postResult.balanceBefore,
      balanceAfter: postResult.balanceAfter,
      ref: refNum,
    },
  });

  return {
    success: true,
    alreadyPosted: false,
    message: `Successfully received ${effectiveQty} ${postResult.item.unit} into stock for '${postResult.item.itemName}'. Balance updated: ${postResult.balanceBefore} -> ${postResult.balanceAfter}.`,
    transaction: postResult.transaction,
    item: postResult.item,
    balanceBefore: postResult.balanceBefore,
    balanceAfter: postResult.balanceAfter,
  };
}

/**
 * Skip an import item with an explicit reason
 */
export async function skipImportItemRecord(batchId: string, itemId: string, reason?: string) {
  const item = await prisma.stockImportItem.findUnique({
    where: { id: itemId },
  });

  if (!item || item.batchId !== batchId) {
    throw new Error("Import item not found.");
  }

  if (item.status === "POSTED") {
    throw new Error("Cannot skip an item that has already been posted to inventory.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const itm = await tx.stockImportItem.update({
      where: { id: itemId },
      data: {
        status: "SKIPPED",
        remarks: reason ? `SKIPPED: ${reason}` : "SKIPPED by operator",
      },
    });

    await tx.stockImportBatch.update({
      where: { id: batchId },
      data: {
        processedRows: { increment: 1 },
        skippedRows: { increment: 1 },
      },
    });

    return itm;
  });

  return updated;
}
