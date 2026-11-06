import { prisma } from "@/lib/db/prisma";
import { generateDocumentNumber } from "@/lib/services/sequenceService";
import { logAudit } from "@/lib/audit/auditLogger";
import { computeStockStatus } from "@/lib/utils/stockStatus";

export interface CreateVerificationItemPayload {
  itemId: string;
  physicalQty: number;
  remarks?: string;
}

export interface CreateVerificationPayload {
  location: string;
  items: CreateVerificationItemPayload[];
  isSubmitted?: boolean;
}

export async function createVerification(
  payload: CreateVerificationPayload,
  userSession: { userId?: string; name: string; role?: string }
) {
  if (!payload.location || !payload.location.trim()) {
    throw new Error("Location is required for physical verification.");
  }

  if (!payload.items || payload.items.length === 0) {
    throw new Error("At least one material item is required for verification.");
  }

  // Validate all physical quantities
  for (const item of payload.items) {
    if (typeof item.physicalQty !== "number" || isNaN(item.physicalQty) || item.physicalQty < 0) {
      throw new Error("Physical quantity cannot be negative or invalid.");
    }
  }

  const verificationNumber = await generateDocumentNumber("VRF");
  const isSubmitted = Boolean(payload.isSubmitted);
  const initialStatus = isSubmitted ? "SUBMITTED" : "DRAFT";

  const result = await prisma.$transaction(async (tx) => {
    // 1. Fetch all InventoryItems referenced
    const itemIds = payload.items.map((i) => i.itemId);
    const dbItems = await tx.inventoryItem.findMany({
      where: { id: { in: itemIds } },
    });

    const dbItemMap = new Map(dbItems.map((item) => [item.id, item]));

    let totalVarianceCount = 0;
    const itemCreateData = [];

    for (const inputItem of payload.items) {
      const invItem = dbItemMap.get(inputItem.itemId);
      if (!invItem) {
        throw new Error(`Material with ID ${inputItem.itemId} not found.`);
      }

      const systemQty = Number(invItem.quantity);
      const physicalQty = Number(inputItem.physicalQty);
      const variance = Number((physicalQty - systemQty).toFixed(4));

      if (variance !== 0) {
        totalVarianceCount++;
      }

      const itemStatus = variance === 0 ? "MATCHED" : "VARIANCE_PENDING";

      itemCreateData.push({
        itemId: invItem.id,
        systemQty,
        physicalQty,
        variance,
        unit: invItem.unit,
        status: itemStatus,
        remarks: inputItem.remarks || null,
      });
    }

    // 2. Create PhysicalVerification record
    const verification = await tx.physicalVerification.create({
      data: {
        verificationNumber,
        location: payload.location,
        status: initialStatus,
        startedBy: userSession.name,
        verifiedBy: userSession.name,
        totalItemsCount: payload.items.length,
        totalVarianceCount,
        items: {
          create: itemCreateData,
        },
      },
      include: {
        items: {
          include: {
            item: true,
          },
        },
      },
    });

    // 3. If submitted immediately and variances exist, create StockAdjustment records
    if (isSubmitted && totalVarianceCount > 0) {
      for (const verItem of verification.items) {
        if (verItem.variance !== 0) {
          const adjNumber = await generateDocumentNumber("ADJ");
          await tx.stockAdjustment.create({
            data: {
              adjustmentNumber: adjNumber,
              verificationId: verification.id,
              verificationItemId: verItem.id,
              itemId: verItem.itemId,
              location: verification.location,
              systemQty: verItem.systemQty,
              physicalQty: verItem.physicalQty,
              adjustmentQty: verItem.variance,
              reason: verItem.remarks || (verItem.variance < 0 ? "Physical Shortage" : "Physical Excess"),
              status: "PENDING",
              requestedBy: userSession.name,
            },
          });
        }
      }
    }

    return verification;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: isSubmitted ? "STOCK_VERIFICATION_SUBMITTED" : "STOCK_VERIFICATION_CREATED",
    entity: "PhysicalVerification",
    entityId: result.id,
    newValue: {
      verificationNumber: result.verificationNumber,
      location: result.location,
      totalItems: result.totalItemsCount,
      totalVariances: result.totalVarianceCount,
      status: result.status,
    },
  });

  if (isSubmitted) {
    // Create notifications for managers & admins
    const managers = await prisma.user.findMany({
      where: { role: { in: ["ADMIN", "STORE_MANAGER"] } },
      select: { id: true },
    });

    for (const m of managers) {
      await prisma.notification.create({
        data: {
          userId: m.id,
          title: `Physical Verification Submitted: ${result.verificationNumber}`,
          message: `Physical count for ${result.location} submitted by ${userSession.name}. ${result.totalVarianceCount} variances detected.`,
          type: "PENDING_APPROVAL",
          entity: "PhysicalVerification",
          entityId: result.id,
        },
      });
    }
  }

  return result;
}

export async function submitVerification(
  verificationId: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  const result = await prisma.$transaction(async (tx) => {
    const verification = await tx.physicalVerification.findUnique({
      where: { id: verificationId },
      include: { items: true },
    });

    if (!verification) {
      throw new Error(`Verification with ID '${verificationId}' not found.`);
    }

    if (verification.status !== "DRAFT") {
      throw new Error(`Only DRAFT verifications can be submitted. Current status: ${verification.status}`);
    }

    // Generate StockAdjustments for non-zero variance items
    for (const verItem of verification.items) {
      if (verItem.variance !== 0) {
        // Check if an adjustment already exists
        const existingAdj = await tx.stockAdjustment.findFirst({
          where: { verificationItemId: verItem.id },
        });

        if (!existingAdj) {
          const adjNumber = await generateDocumentNumber("ADJ");
          await tx.stockAdjustment.create({
            data: {
              adjustmentNumber: adjNumber,
              verificationId: verification.id,
              verificationItemId: verItem.id,
              itemId: verItem.itemId,
              location: verification.location,
              systemQty: verItem.systemQty,
              physicalQty: verItem.physicalQty,
              adjustmentQty: verItem.variance,
              reason: verItem.remarks || (verItem.variance < 0 ? "Physical Shortage" : "Physical Excess"),
              status: "PENDING",
              requestedBy: userSession.name,
            },
          });
        }
      }
    }

    const updated = await tx.physicalVerification.update({
      where: { id: verificationId },
      data: {
        status: "SUBMITTED",
        updatedAt: new Date(),
      },
      include: {
        items: { include: { item: true } },
        adjustments: true,
      },
    });

    return updated;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_VERIFICATION_SUBMITTED",
    entity: "PhysicalVerification",
    entityId: result.id,
    newValue: {
      verificationNumber: result.verificationNumber,
      status: "SUBMITTED",
    },
  });

  return result;
}

export async function approveVerification(
  verificationId: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  const result = await prisma.$transaction(async (tx) => {
    const verification = await tx.physicalVerification.findUnique({
      where: { id: verificationId },
      include: { items: true, adjustments: true },
    });

    if (!verification) {
      throw new Error(`Verification with ID '${verificationId}' not found.`);
    }

    if (verification.status !== "SUBMITTED") {
      throw new Error(`Only SUBMITTED verifications can be approved. Current status: ${verification.status}`);
    }

    // Separation of duty protection: Creator cannot approve their own verification
    if (verification.verifiedBy === userSession.name && userSession.role !== "ADMIN") {
      throw new Error("Self-approval protection: You cannot approve a verification session created by yourself.");
    }

    // Auto-approve linked adjustments if pending
    await tx.stockAdjustment.updateMany({
      where: { verificationId, status: "PENDING" },
      data: {
        status: "APPROVED",
        approvedBy: userSession.name,
        approvedAt: new Date(),
      },
    });

    const updated = await tx.physicalVerification.update({
      where: { id: verificationId },
      data: {
        status: "APPROVED",
        approvedBy: userSession.name,
        approvedAt: new Date(),
      },
      include: { items: { include: { item: true } }, adjustments: true },
    });

    return updated;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_VERIFICATION_APPROVED",
    entity: "PhysicalVerification",
    entityId: result.id,
    newValue: {
      verificationNumber: result.verificationNumber,
      approvedBy: userSession.name,
    },
  });

  return result;
}

export async function rejectVerification(
  verificationId: string,
  rejectionReason: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  if (!rejectionReason || !rejectionReason.trim()) {
    throw new Error("Rejection reason is required.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const verification = await tx.physicalVerification.findUnique({
      where: { id: verificationId },
    });

    if (!verification) {
      throw new Error(`Verification with ID '${verificationId}' not found.`);
    }

    if (verification.status !== "SUBMITTED" && verification.status !== "APPROVED") {
      throw new Error(`Cannot reject verification in status: ${verification.status}`);
    }

    // Reject linked adjustments
    await tx.stockAdjustment.updateMany({
      where: { verificationId, status: { in: ["PENDING", "APPROVED"] } },
      data: {
        status: "REJECTED",
        rejectedBy: userSession.name,
        rejectedAt: new Date(),
        rejectionReason,
      },
    });

    const updated = await tx.physicalVerification.update({
      where: { id: verificationId },
      data: {
        status: "REJECTED",
        rejectionReason,
        updatedAt: new Date(),
      },
      include: { items: true, adjustments: true },
    });

    return updated;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_VERIFICATION_REJECTED",
    entity: "PhysicalVerification",
    entityId: result.id,
    newValue: {
      verificationNumber: result.verificationNumber,
      rejectionReason,
    },
  });

  return result;
}

export async function approveAdjustment(
  adjustmentId: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  const result = await prisma.$transaction(async (tx) => {
    const adj = await tx.stockAdjustment.findUnique({
      where: { id: adjustmentId },
    });

    if (!adj) {
      throw new Error(`Adjustment with ID '${adjustmentId}' not found.`);
    }

    if (adj.status !== "PENDING") {
      throw new Error(`Only PENDING adjustments can be approved. Current status: ${adj.status}`);
    }

    // Separation of duty protection
    if (adj.requestedBy === userSession.name && userSession.role !== "ADMIN") {
      throw new Error("Self-approval protection: You cannot approve a stock adjustment requested by yourself.");
    }

    const updated = await tx.stockAdjustment.update({
      where: { id: adjustmentId },
      data: {
        status: "APPROVED",
        approvedBy: userSession.name,
        approvedAt: new Date(),
      },
      include: { item: true },
    });

    return updated;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_ADJUSTMENT_APPROVED",
    entity: "StockAdjustment",
    entityId: result.id,
    newValue: {
      adjustmentNumber: result.adjustmentNumber,
      approvedBy: userSession.name,
    },
  });

  return result;
}

export async function rejectAdjustment(
  adjustmentId: string,
  rejectionReason: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  if (!rejectionReason || !rejectionReason.trim()) {
    throw new Error("Rejection reason is required.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const adj = await tx.stockAdjustment.findUnique({
      where: { id: adjustmentId },
    });

    if (!adj) {
      throw new Error(`Adjustment with ID '${adjustmentId}' not found.`);
    }

    if (adj.status !== "PENDING" && adj.status !== "APPROVED") {
      throw new Error(`Cannot reject adjustment with status: ${adj.status}`);
    }

    const updated = await tx.stockAdjustment.update({
      where: { id: adjustmentId },
      data: {
        status: "REJECTED",
        rejectedBy: userSession.name,
        rejectedAt: new Date(),
        rejectionReason,
      },
    });

    return updated;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_ADJUSTMENT_REJECTED",
    entity: "StockAdjustment",
    entityId: result.id,
    newValue: {
      adjustmentNumber: result.adjustmentNumber,
      rejectionReason,
    },
  });

  return result;
}

export async function executeAdjustment(
  adjustmentId: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  const result = await prisma.$transaction(async (tx) => {
    // 1. Fetch adjustment
    const adj = await tx.stockAdjustment.findUnique({
      where: { id: adjustmentId },
      include: { item: true, verification: true },
    });

    if (!adj) {
      throw new Error(`Stock adjustment '${adjustmentId}' not found.`);
    }

    // Duplicate execution protection
    if (adj.status === "COMPLETED") {
      throw new Error(`CONFLICT: Adjustment '${adj.adjustmentNumber}' has already been executed.`);
    }

    if (adj.status !== "APPROVED") {
      throw new Error(`Only APPROVED stock adjustments can be executed. Current status: ${adj.status}`);
    }

    // 2. Lock target InventoryItem row using FOR UPDATE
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
      WHERE "id" = ${adj.itemId}
      FOR UPDATE
    `;

    if (!rows || rows.length === 0) {
      throw new Error(`Inventory item '${adj.itemId}' not found in database.`);
    }

    const item = rows[0];
    const liveQty = Number(item.quantity);
    const capturedSystemQty = Number(adj.systemQty);

    // 3. MANDATORY STALE BASELINE PROTECTION CHECK
    if (Math.abs(liveQty - capturedSystemQty) > 0.0001) {
      throw new Error(
        `STALE BASELINE DETECTED: Current system stock (${liveQty} ${item.unit}) has changed since the verification snapshot was captured (${capturedSystemQty} ${item.unit}). Adjustment blocked for recount.`
      );
    }

    // 4. Calculate target stock balance
    const adjustmentQty = Number(adj.adjustmentQty);
    const newQty = Number((liveQty + adjustmentQty).toFixed(4));

    if (newQty < 0) {
      throw new Error(
        `INVALID ADJUSTMENT: Stock cannot become negative. Calculated stock: ${newQty} ${item.unit}.`
      );
    }

    const newStatus = computeStockStatus(newQty);

    // 5. Update InventoryItem quantity
    const updatedItem = await tx.inventoryItem.update({
      where: { id: item.id },
      data: {
        quantity: newQty,
        status: newStatus,
        updatedBy: userSession.name,
        updatedAt: new Date(),
      },
    });

    // 6. Create StockTransaction ledger entry
    const transactionType = adjustmentQty >= 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";
    const stockTx = await tx.stockTransaction.create({
      data: {
        itemId: item.id,
        transactionType,
        quantity: Math.abs(adjustmentQty),
        balanceBefore: liveQty,
        balanceAfter: newQty,
        referenceNumber: adj.adjustmentNumber,
        remarks: `Physical stock adjustment (${adj.reason}) - Ref: ${adj.adjustmentNumber}`,
        createdBy: userSession.name,
        verificationId: adj.verificationId || null,
        adjustmentId: adj.id,
      },
    });

    // 7. Update StockAdjustment status to COMPLETED
    const completedAdj = await tx.stockAdjustment.update({
      where: { id: adj.id },
      data: {
        status: "COMPLETED",
        updatedAt: new Date(),
      },
    });

    // 8. Update PhysicalVerificationItem status to ADJUSTED
    if (adj.verificationItemId) {
      await tx.physicalVerificationItem.update({
        where: { id: adj.verificationItemId },
        data: { status: "ADJUSTED" },
      });
    }

    // 9. If all items in PhysicalVerification are MATCHED or ADJUSTED, complete verification
    if (adj.verificationId) {
      const remainingPending = await tx.physicalVerificationItem.count({
        where: {
          verificationId: adj.verificationId,
          status: "VARIANCE_PENDING",
        },
      });

      if (remainingPending === 0) {
        await tx.physicalVerification.update({
          where: { id: adj.verificationId },
          data: {
            status: "COMPLETED",
            updatedAt: new Date(),
          },
        });
      }
    }

    return { item: updatedItem, transaction: stockTx, adjustment: completedAdj };
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_ADJUSTMENT_COMPLETED",
    entity: "StockAdjustment",
    entityId: result.adjustment.id,
    newValue: {
      adjustmentNumber: result.adjustment.adjustmentNumber,
      itemCode: result.item.itemCode,
      adjustmentQty: result.adjustment.adjustmentQty,
      balanceBefore: result.transaction.balanceBefore,
      balanceAfter: result.transaction.balanceAfter,
    },
  });

  return result;
}

export async function completeVerification(
  verificationId: string,
  userSession: { userId?: string; name: string; role?: string }
) {
  const result = await prisma.$transaction(async (tx) => {
    const verification = await tx.physicalVerification.findUnique({
      where: { id: verificationId },
      include: { items: true, adjustments: true },
    });

    if (!verification) {
      throw new Error(`Verification with ID '${verificationId}' not found.`);
    }

    // Check if any items remain in VARIANCE_PENDING status
    const pendingVarianceCount = await tx.physicalVerificationItem.count({
      where: {
        verificationId,
        status: "VARIANCE_PENDING",
      },
    });

    if (pendingVarianceCount > 0) {
      throw new Error(
        `CANNOT COMPLETE VERIFICATION: ${pendingVarianceCount} item(s) have unresolved variances. Linked stock adjustments must be executed or resolved first.`
      );
    }

    const updated = await tx.physicalVerification.update({
      where: { id: verificationId },
      data: {
        status: "COMPLETED",
        updatedAt: new Date(),
      },
      include: { items: true, adjustments: true },
    });

    return updated;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "STOCK_VERIFICATION_COMPLETED",
    entity: "PhysicalVerification",
    entityId: result.id,
    newValue: {
      verificationNumber: result.verificationNumber,
      status: "COMPLETED",
    },
  });

  return result;
}
