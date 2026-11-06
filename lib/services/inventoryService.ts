import { prisma } from "@/lib/db/prisma";
import { validateClassificationPath } from "./masterService";
import { logAudit } from "@/lib/audit/auditLogger";
import {
  computeStockStatus,
  getStockStatusPrismaFilter,
  DEFAULT_LOW_STOCK_THRESHOLD,
} from "@/lib/utils/stockStatus";

export interface CreateItemPayload {
  materialRegisterSerialNo?: string | null;
  itemCode?: string;
  itemName: string;
  category: string;
  category1?: string | null;
  category2?: string | null;
  category3?: string | null;
  category4?: string | null;
  category5?: string | null;
  categoryNodeId?: string | null;
  categoryOther?: string | null;
  category1Other?: string | null;
  category2Other?: string | null;
  category3Other?: string | null;
  category4Other?: string | null;
  category5Other?: string | null;
  location: string;
  subLocation?: string | null;
  manufacturer?: string | null;
  modelNumber?: string | null;
  partNumber?: string | null;
  countryOfOrigin?: string | null;
  supplierName?: string | null;
  supplierContact?: string | null;
  poReference?: string | null;
  quantity: number;
  unit: string;
  minimumStock: number;
  maximumStock: number;
  purchasePrice?: number | null;
  sellingPrice?: number | null;
  purchaseDate?: string | null;
  status?: string | null;
  description?: string | null;
  specificationSummary?: string | null;
  barcode?: string | null;
  specifications?: Record<string, string>; // specDefId -> value
}

export async function createInventoryItem(payload: CreateItemPayload, userSession: { name: string; role?: string; userId?: string }) {
  // 0. Validate Material Register Serial Number (Mandatory for new items)
  const serialNo = payload.materialRegisterSerialNo !== undefined && payload.materialRegisterSerialNo !== null
    ? String(payload.materialRegisterSerialNo).trim()
    : "";
  if (!serialNo) {
    throw new Error("Material Register Serial Number is required.");
  }

  // 0b. Validate location
  const loc = payload.location?.trim();
  if (!loc || loc === "Other") {
    throw new Error("Please enter the location.");
  }

  // 1. Validate classification path
  const pathValidation = await validateClassificationPath({
    category: payload.category,
    category1: payload.category1,
    category2: payload.category2,
    category3: payload.category3,
    category4: payload.category4,
    category5: payload.category5,
    categoryNodeId: payload.categoryNodeId,
  });

  if (!pathValidation.isValid) {
    throw new Error(`Invalid Classification: ${pathValidation.errorMessage}`);
  }

  // 1b. Validate required specifications for the resolved leaf node
  if (pathValidation.leafNodeId) {
    const requiredSpecs = await prisma.specificationDefinition.findMany({
      where: { categoryNodeId: pathValidation.leafNodeId, required: true, isActive: true },
      select: { id: true, label: true },
    });
    const providedSpecs = payload.specifications || {};
    const missing = requiredSpecs.filter(
      (spec) => !providedSpecs[spec.id] || !providedSpecs[spec.id].trim()
    );
    if (missing.length > 0) {
      throw new Error(
        `Required specification(s) missing: ${missing.map((s) => s.label).join(", ")}. Please fill in all required fields.`
      );
    }
  }

  // Determine stock status using exact business rule (source of truth: available quantity)
  const qty = Number(payload.quantity) || 0;
  const minStock = Number(payload.minimumStock) || 0;
  const status = computeStockStatus(qty);

  // Create Item & Specifications in atomic transaction
  const newItem = await prisma.$transaction(async (tx) => {
    let itemCode = payload.itemCode?.trim();
    if (!itemCode) {
      const count = await tx.inventoryItem.count();
      let candidate = `NML-ELE-${(count + 1).toString().padStart(5, "0")}`;
      let attempts = 0;
      while (await tx.inventoryItem.findFirst({ where: { itemCode: candidate } })) {
        attempts++;
        candidate = `NML-ELE-${(count + 1 + attempts).toString().padStart(5, "0")}`;
      }
      itemCode = candidate;
    } else {
      const existing = await tx.inventoryItem.findFirst({
        where: { itemCode, location: payload.location },
      });
      if (existing) {
        throw new Error(`Item Code '${itemCode}' already exists at location '${payload.location}'.`);
      }
    }

    // Multiple materials can share the same Material Register Serial Number (e.g. relay + socket under same register entry)

    // Material Name duplicate protection: if material already exists in category or location, do not create duplicate item
    const duplicateNameItem = await tx.inventoryItem.findFirst({
      where: {
        itemName: { equals: payload.itemName.trim(), mode: "insensitive" },
        category: payload.category,
      },
      select: { itemCode: true, itemName: true, category: true, quantity: true, unit: true },
    });
    if (duplicateNameItem) {
      throw new Error(
        `Material '${duplicateNameItem.itemName}' already exists in category '${duplicateNameItem.category}' (Item Code: ${duplicateNameItem.itemCode}, Current Stock: ${duplicateNameItem.quantity} ${duplicateNameItem.unit}). To add stock, please use Stock IN instead of creating a duplicate inventory record.`
      );
    }

    const qrCodeData = `/inventory/${itemCode}`;
    const barcodeData = payload.barcode?.trim() || itemCode;

    const item = await tx.inventoryItem.create({
      data: {
        materialRegisterSerialNo: serialNo,
        itemCode,
        itemName: payload.itemName,
        category: payload.category,
        category1: payload.category1 || null,
        category2: payload.category2 || null,
        category3: payload.category3 || null,
        category4: payload.category4 || null,
        category5: payload.category5 || null,
        categoryOther: payload.categoryOther || null,
        category1Other: payload.category1Other || null,
        category2Other: payload.category2Other || null,
        category3Other: payload.category3Other || null,
        category4Other: payload.category4Other || null,
        category5Other: payload.category5Other || null,
        location: payload.location,
        subLocation: payload.subLocation || null,
        manufacturer: payload.manufacturer || null,
        modelNumber: payload.modelNumber || null,
        partNumber: payload.partNumber || null,
        countryOfOrigin: payload.countryOfOrigin || null,
        supplierName: payload.supplierName || null,
        supplierContact: payload.supplierContact || null,
        poReference: payload.poReference || null,
        quantity: qty,
        unit: payload.unit,
        minimumStock: minStock,
        maximumStock: Number(payload.maximumStock) || 0,
        purchasePrice: payload.purchasePrice ? Number(payload.purchasePrice) : null,
        sellingPrice: payload.sellingPrice ? Number(payload.sellingPrice) : null,
        purchaseDate: payload.purchaseDate ? new Date(payload.purchaseDate) : null,
        description: payload.description || null,
        specificationSummary: payload.specificationSummary || null,
        qrCode: qrCodeData,
        barcode: barcodeData,
        status,
        createdBy: userSession.name,
      },
    });

    // Create Initial Stock IN transaction if opening qty > 0
    if (qty > 0) {
      await tx.stockTransaction.create({
        data: {
          itemId: item.id,
          transactionType: "IN",
          quantity: qty,
          balanceBefore: 0,
          balanceAfter: qty,
          referenceNumber: payload.poReference || "OPENING_STOCK",
          remarks: "Initial Inventory Quantity",
          createdBy: userSession.name,
        },
      });
    }

    // Attach Specification Records
    if (payload.specifications) {
      const specEntries = Object.entries(payload.specifications).filter(([_, val]) => val && val.trim() !== "");
      for (const [specDefId, specVal] of specEntries) {
        await tx.inventoryItemSpecification.create({
          data: {
            itemId: item.id,
            specificationDefinitionId: specDefId,
            value: specVal.trim(),
          },
        });
      }
    }

    return item;
  });

  // Audit Log
  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "CREATE_ITEM",
    entity: "InventoryItem",
    entityId: newItem.id,
    newValue: newItem,
  });

  return newItem;
}

export async function updateInventoryItem(itemCode: string, payload: CreateItemPayload, userSession: { name: string; role?: string; userId?: string }) {
  const existingItem = await prisma.inventoryItem.findFirst({ where: { itemCode } });
  if (!existingItem) {
    throw new Error(`Inventory item with code '${itemCode}' not found.`);
  }

  // Validate path
  const pathValidation = await validateClassificationPath({
    category: payload.category,
    category1: payload.category1,
    category2: payload.category2,
    category3: payload.category3,
    category4: payload.category4,
    category5: payload.category5,
    categoryNodeId: payload.categoryNodeId,
  });

  if (!pathValidation.isValid) {
    throw new Error(`Invalid Classification: ${pathValidation.errorMessage}`);
  }

  // Validate required specifications for the resolved leaf node
  if (pathValidation.leafNodeId) {
    const requiredSpecs = await prisma.specificationDefinition.findMany({
      where: { categoryNodeId: pathValidation.leafNodeId, required: true, isActive: true },
      select: { id: true, label: true },
    });
    const providedSpecs = payload.specifications || {};
    const missing = requiredSpecs.filter(
      (spec) => !providedSpecs[spec.id] || !providedSpecs[spec.id].trim()
    );
    if (missing.length > 0) {
      throw new Error(
        `Required specification(s) missing: ${missing.map((s) => s.label).join(", ")}. Please fill in all required fields.`
      );
    }
  }

  const qty = payload.quantity !== undefined ? Number(payload.quantity) : existingItem.quantity;
  const minStock = payload.minimumStock !== undefined ? Number(payload.minimumStock) : existingItem.minimumStock;
  const status = computeStockStatus(qty);

  const updated = await prisma.$transaction(async (tx) => {
    // Delete existing specs
    await tx.inventoryItemSpecification.deleteMany({
      where: { itemId: existingItem.id },
    });

    // Handle Material Register Serial Number on edit
    let serialToUpdate = existingItem.materialRegisterSerialNo;
    if (payload.materialRegisterSerialNo !== undefined) {
      const cleanSerial = payload.materialRegisterSerialNo !== null ? String(payload.materialRegisterSerialNo).trim() : "";
      if (!cleanSerial) {
        throw new Error("Material Register Serial Number is required.");
      }
      serialToUpdate = cleanSerial;
    }

    const item = await tx.inventoryItem.update({
      where: { id: existingItem.id },
      data: {
        materialRegisterSerialNo: serialToUpdate,
        itemName: payload.itemName,
        category: payload.category,
        category1: payload.category1 || null,
        category2: payload.category2 || null,
        category3: payload.category3 || null,
        category4: payload.category4 || null,
        category5: payload.category5 || null,
        categoryOther: payload.categoryOther || null,
        category1Other: payload.category1Other || null,
        category2Other: payload.category2Other || null,
        category3Other: payload.category3Other || null,
        category4Other: payload.category4Other || null,
        category5Other: payload.category5Other || null,
        location: payload.location,
        subLocation: payload.subLocation || null,
        manufacturer: payload.manufacturer || null,
        modelNumber: payload.modelNumber || null,
        partNumber: payload.partNumber || null,
        countryOfOrigin: payload.countryOfOrigin || null,
        supplierName: payload.supplierName || null,
        supplierContact: payload.supplierContact || null,
        poReference: payload.poReference || null,
        quantity: qty,
        unit: payload.unit,
        minimumStock: minStock,
        maximumStock: Number(payload.maximumStock) || 0,
        purchasePrice: payload.purchasePrice ? Number(payload.purchasePrice) : null,
        sellingPrice: payload.sellingPrice ? Number(payload.sellingPrice) : null,
        purchaseDate: payload.purchaseDate ? new Date(payload.purchaseDate) : null,
        description: payload.description || null,
        specificationSummary: payload.specificationSummary || null,
        barcode: payload.barcode || existingItem.barcode,
        status,
        updatedBy: userSession.name,
      },
    });

    // Re-create specifications
    if (payload.specifications) {
      const specEntries = Object.entries(payload.specifications).filter(([_, val]) => val && val.trim() !== "");
      for (const [specDefId, specVal] of specEntries) {
        await tx.inventoryItemSpecification.create({
          data: {
            itemId: item.id,
            specificationDefinitionId: specDefId,
            value: specVal.trim(),
          },
        });
      }
    }

    return item;
  });

  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "UPDATE_ITEM",
    entity: "InventoryItem",
    entityId: updated.id,
    oldValue: existingItem,
    newValue: updated,
  });

  return updated;
}

export async function getInventoryItemByCode(identifier: string) {
  const trimmed = identifier.trim();
  const item = await prisma.inventoryItem.findFirst({
    where: {
      OR: [
        { itemCode: trimmed },
        { barcode: trimmed },
        { id: trimmed },
      ],
    },
    include: {
      specifications: {
        include: {
          specificationDefinition: true,
        },
      },
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (item) {
    (item as any).status = computeStockStatus(item.quantity);
  }

  return item;
}

export async function getInventoryItems(params: {
  search?: string;
  category?: string;
  category1?: string;
  category2?: string;
  category3?: string;
  category4?: string;
  category5?: string;
  status?: string;
  location?: string;
  missingSerialNo?: boolean;
  fromDate?: string;
  toDate?: string;
  datePreset?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(10000, Math.max(1, params.limit || 20));
  const skip = (page - 1) * limit;

  const where: any = {};

  if (params.missingSerialNo) {
    where.OR = [
      { materialRegisterSerialNo: null },
      { materialRegisterSerialNo: "" },
    ];
  }

  if (params.category) {
    where.category = params.category;
  }
  if (params.category1) {
    where.category1 = params.category1;
  }
  if (params.category2) {
    where.category2 = params.category2;
  }
  if (params.category3) {
    where.category3 = params.category3;
  }
  if (params.category4) {
    where.category4 = params.category4;
  }
  if (params.category5) {
    where.category5 = params.category5;
  }

  if (params.status) {
    const statusFilter = getStockStatusPrismaFilter(params.status);
    if (statusFilter) {
      Object.assign(where, statusFilter);
    } else {
      where.status = params.status;
    }
  }

  if (params.location) {
    where.location = params.location;
  }

  // Date Filtering (checks both createdAt and purchaseDate)
  let startDate: Date | undefined;
  let endDate: Date | undefined;

  const now = new Date();
  if (params.datePreset === "TODAY") {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  } else if (params.datePreset === "THIS_MONTH") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  } else if (params.datePreset === "THIS_YEAR") {
    startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  } else {
    if (params.fromDate) {
      startDate = new Date(params.fromDate);
      startDate.setHours(0, 0, 0, 0);
    }
    if (params.toDate) {
      endDate = new Date(params.toDate);
      endDate.setHours(23, 59, 59, 999);
    }
  }

  if (startDate || endDate) {
    const dateFilterObj: any = {};
    if (startDate) dateFilterObj.gte = startDate;
    if (endDate) dateFilterObj.lte = endDate;

    where.OR = [
      { createdAt: dateFilterObj },
      { purchaseDate: dateFilterObj },
    ];
  }

  if (params.search) {
    const q = params.search.trim();
    const searchConditions = [
      { itemCode: { contains: q, mode: "insensitive" } },
      { itemName: { contains: q, mode: "insensitive" } },
      { materialRegisterSerialNo: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
      { category1: { contains: q, mode: "insensitive" } },
      { category2: { contains: q, mode: "insensitive" } },
      { category3: { contains: q, mode: "insensitive" } },
      { category4: { contains: q, mode: "insensitive" } },
      { category5: { contains: q, mode: "insensitive" } },
      { categoryOther: { contains: q, mode: "insensitive" } },
      { location: { contains: q, mode: "insensitive" } },
      { manufacturer: { contains: q, mode: "insensitive" } },
      { supplierName: { contains: q, mode: "insensitive" } },
      { barcode: { contains: q, mode: "insensitive" } },
    ];

    if (where.OR) {
      where.AND = [
        { OR: where.OR },
        { OR: searchConditions },
      ];
      delete where.OR;
    } else {
      where.OR = searchConditions;
    }
  }

  const [items, total] = await Promise.all([
    prisma.inventoryItem.findMany({
      where,
      include: {
        specifications: {
          include: {
            specificationDefinition: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.inventoryItem.count({ where }),
  ]);

  const processedItems = items.map((item) => ({
    ...item,
    status: computeStockStatus(item.quantity),
  }));

  return {
    items: processedItems,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function deleteInventoryItem(
  itemCode: string,
  userSession: { name: string; role?: string; userId?: string }
) {
  const existingItem = await prisma.inventoryItem.findFirst({
    where: { itemCode },
    include: {
      specifications: true,
      transactions: true,
      requestItems: true,
      transferItems: true,
      returns: true,
      verificationItems: true,
      adjustments: true,
    },
  });

  if (!existingItem) {
    throw new Error(`Inventory item with code '${itemCode}' not found.`);
  }

  // Perform cascading delete inside a transaction
  await prisma.$transaction(async (tx) => {
    // 1. Delete inventory item specifications (cascade from schema, but explicit for safety)
    await tx.inventoryItemSpecification.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 2. Delete stock transactions linked to this item
    await tx.stockTransaction.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 3. Delete material request items linked to this item
    await tx.materialRequestItem.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 4. Delete transfer items linked to this item
    await tx.transferItem.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 5. Delete material returns linked to this item
    await tx.materialReturn.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 6. Delete physical verification items linked to this item
    await tx.physicalVerificationItem.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 7. Delete stock adjustments linked to this item
    await tx.stockAdjustment.deleteMany({
      where: { itemId: existingItem.id },
    });

    // 8. Finally, delete the inventory item itself
    await tx.inventoryItem.delete({
      where: { id: existingItem.id },
    });
  });

  // Audit Log
  await logAudit({
    userId: userSession.userId,
    userName: userSession.name,
    userRole: userSession.role,
    action: "DELETE_ITEM_PERMANENT",
    entity: "InventoryItem",
    entityId: existingItem.id,
    oldValue: existingItem,
    newValue: null,
  });

  return existingItem;
}

export async function checkMaterialRegisterSerialDuplicate(
  serialNo: string,
  category?: string,
  excludeItemId?: string
) {
  const cleanSerial = serialNo.trim();
  if (!cleanSerial) {
    return { isDuplicate: false, hasOtherMaterials: false, count: 0, existingItems: [] };
  }

  // Find all items sharing this Material Register Serial Number (allowed in physical registers)
  const existingItems = await prisma.inventoryItem.findMany({
    where: {
      materialRegisterSerialNo: { equals: cleanSerial, mode: "insensitive" },
      ...(excludeItemId ? { id: { not: excludeItemId }, itemCode: { not: excludeItemId } } : {}),
    },
    select: {
      id: true,
      itemCode: true,
      itemName: true,
      category: true,
      location: true,
      quantity: true,
      unit: true,
    },
  });

  if (existingItems.length > 0) {
    return {
      isDuplicate: false,
      hasOtherMaterials: true,
      count: existingItems.length,
      existingItems,
      existingItem: existingItems[0],
      message: `Serial Number '${cleanSerial}' is also recorded for '${existingItems[0].itemName}' (${existingItems[0].itemCode}). Multiple materials per register serial number are allowed.`,
    };
  }

  return { isDuplicate: false, hasOtherMaterials: false, count: 0, existingItems: [] };
}

export async function checkMaterialNameDuplicate(
  itemName: string,
  category?: string,
  excludeItemId?: string
) {
  const cleanName = itemName.trim();
  if (!cleanName) {
    return { isDuplicate: false };
  }

  // Exact or case-insensitive match on itemName in target category
  if (category) {
    const categoryMatch = await prisma.inventoryItem.findFirst({
      where: {
        itemName: { equals: cleanName, mode: "insensitive" },
        category: category,
        ...(excludeItemId ? { id: { not: excludeItemId } } : {}),
      },
      select: {
        id: true,
        itemCode: true,
        itemName: true,
        category: true,
        location: true,
        quantity: true,
        unit: true,
        materialRegisterSerialNo: true,
      },
    });

    if (categoryMatch) {
      return {
        isDuplicate: true,
        existingItem: categoryMatch,
        message: `Material '${categoryMatch.itemName}' already exists in this category (Code: ${categoryMatch.itemCode}, Current Stock: ${categoryMatch.quantity} ${categoryMatch.unit}). Do not add a duplicate item. Use Stock IN instead.`,
      };
    }
  }

  // Cross-category check across all inventory
  const globalMatch = await prisma.inventoryItem.findFirst({
    where: {
      itemName: { equals: cleanName, mode: "insensitive" },
      ...(excludeItemId ? { id: { not: excludeItemId } } : {}),
    },
    select: {
      id: true,
      itemCode: true,
      itemName: true,
      category: true,
      location: true,
      quantity: true,
      unit: true,
      materialRegisterSerialNo: true,
    },
  });

  if (globalMatch) {
    return {
      isDuplicate: true,
      existingItem: globalMatch,
      message: `Material '${globalMatch.itemName}' already exists in catalog under category '${globalMatch.category}' (Code: ${globalMatch.itemCode}, Current Stock: ${globalMatch.quantity} ${globalMatch.unit}). If receiving additional stock, use Stock IN.`,
    };
  }

  return { isDuplicate: false };
}
