import { prisma } from "@/lib/db/prisma";
import { formatDDMMYYYY } from "@/lib/utils/dateUtils";

export interface StockTransactionQueryParams {
  search?: string;
  transactionType?: string; // "ALL" | "IN" | "OUT"
  category?: string;
  category1?: string;
  category2?: string;
  category3?: string;
  category4?: string;
  itemId?: string;
  itemCode?: string;
  datePreset?: string; // "ALL" | "PREVIOUS_1_MONTH" | "CURRENT_YEAR" | "YEARLY" | "CUSTOM"
  year?: number;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface StockTransactionQueryError {
  status: number;
  code: string;
  message: string;
}

export function buildStockTransactionWhere(params: StockTransactionQueryParams): {
  where?: any;
  error?: StockTransactionQueryError;
} {
  const conditions: any[] = [];

  // 1. Transaction Type Filter
  if (params.transactionType && params.transactionType !== "ALL") {
    const typeUpper = params.transactionType.toUpperCase();
    if (typeUpper !== "IN" && typeUpper !== "OUT") {
      return {
        error: {
          status: 400,
          code: "INVALID_TRANSACTION_TYPE",
          message: "Invalid transactionType. Allowed values are ALL, IN, OUT.",
        },
      };
    }
    conditions.push({ transactionType: typeUpper });
  }

  // 2. Exact Category & Item Filters
  const itemWhere: any = {};
  if (params.category) itemWhere.category = params.category;
  if (params.category1) itemWhere.category1 = params.category1;
  if (params.category2) itemWhere.category2 = params.category2;
  if (params.category3) itemWhere.category3 = params.category3;
  if (params.category4) itemWhere.category4 = params.category4;
  if (params.itemCode) itemWhere.itemCode = params.itemCode;

  if (Object.keys(itemWhere).length > 0) {
    conditions.push({ item: itemWhere });
  }

  if (params.itemId) {
    conditions.push({ itemId: params.itemId });
  }

  // 3. Date Preset Filters (respects actual transactionDate with fallback to createdAt)
  const datePreset = params.datePreset || "ALL";
  if (datePreset !== "ALL") {
    const now = new Date();

    if (datePreset === "PREVIOUS_1_MONTH") {
      const oneMonthAgo = new Date(now);
      oneMonthAgo.setMonth(now.getMonth() - 1);
      conditions.push({
        OR: [
          { actualTransactionDate: { gte: oneMonthAgo } },
          { transactionDate: { gte: oneMonthAgo } },
          { actualTransactionDate: null, transactionDate: null, createdAt: { gte: oneMonthAgo } },
        ],
      });
    } else if (datePreset === "CURRENT_YEAR") {
      const startOfYear = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      const startOfNextYear = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
      conditions.push({
        OR: [
          { actualTransactionDate: { gte: startOfYear, lt: startOfNextYear } },
          { transactionDate: { gte: startOfYear, lt: startOfNextYear } },
          { actualTransactionDate: null, transactionDate: null, createdAt: { gte: startOfYear, lt: startOfNextYear } },
        ],
      });
    } else if (datePreset === "YEARLY") {
      const yr = Number(params.year);
      if (!params.year || isNaN(yr) || yr < 1900 || yr > 2100) {
        return {
          error: {
            status: 400,
            code: "INVALID_YEAR",
            message: "A valid integer year parameter is required for YEARLY date preset.",
          },
        };
      }
      const startOfYear = new Date(yr, 0, 1, 0, 0, 0, 0);
      const startOfNextYear = new Date(yr + 1, 0, 1, 0, 0, 0, 0);
      conditions.push({
        OR: [
          { actualTransactionDate: { gte: startOfYear, lt: startOfNextYear } },
          { transactionDate: { gte: startOfYear, lt: startOfNextYear } },
          { actualTransactionDate: null, transactionDate: null, createdAt: { gte: startOfYear, lt: startOfNextYear } },
        ],
      });
    } else if (datePreset === "CUSTOM") {
      if (!params.fromDate || !params.toDate) {
        return {
          error: {
            status: 400,
            code: "MISSING_DATE_RANGE",
            message: "fromDate and toDate are required for CUSTOM date range",
          },
        };
      }

      const fromParsed = new Date(params.fromDate);
      const toParsed = new Date(params.toDate);

      if (isNaN(fromParsed.getTime()) || isNaN(toParsed.getTime())) {
        return {
          error: {
            status: 400,
            code: "INVALID_DATE_RANGE",
            message: "fromDate and toDate must be valid date strings.",
          },
        };
      }

      // Start of fromDate
      const start = new Date(fromParsed.getFullYear(), fromParsed.getMonth(), fromParsed.getDate(), 0, 0, 0, 0);
      // End of toDate (half open: start of day after toDate)
      const end = new Date(toParsed.getFullYear(), toParsed.getMonth(), toParsed.getDate() + 1, 0, 0, 0, 0);

      if (start.getTime() > end.getTime()) {
        return {
          error: {
            status: 400,
            code: "INVALID_DATE_RANGE",
            message: "fromDate cannot be later than toDate",
          },
        };
      }

      conditions.push({
        OR: [
          { actualTransactionDate: { gte: start, lt: end } },
          { transactionDate: { gte: start, lt: end } },
          { actualTransactionDate: null, transactionDate: null, createdAt: { gte: start, lt: end } },
        ],
      });
    }
  }

  // 4. Case-Insensitive Search
  if (params.search && params.search.trim()) {
    const q = params.search.trim();
    conditions.push({
      OR: [
        { item: { itemCode: { contains: q, mode: "insensitive" } } },
        { item: { itemName: { contains: q, mode: "insensitive" } } },
        { item: { materialRegisterSerialNo: { contains: q, mode: "insensitive" } } },
        { materialRegisterSerialNo: { contains: q, mode: "insensitive" } },
        { item: { category: { contains: q, mode: "insensitive" } } },
        { item: { category1: { contains: q, mode: "insensitive" } } },
        { item: { category2: { contains: q, mode: "insensitive" } } },
        { item: { category3: { contains: q, mode: "insensitive" } } },
        { item: { category4: { contains: q, mode: "insensitive" } } },
        { referenceNumber: { contains: q, mode: "insensitive" } },
        { issuedTo: { contains: q, mode: "insensitive" } },
        { createdBy: { contains: q, mode: "insensitive" } },
        { transactionType: { contains: q, mode: "insensitive" } },
        { remarks: { contains: q, mode: "insensitive" } },
        { department: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const where = conditions.length > 0 ? { AND: conditions } : {};
  return { where };
}

export async function getStockTransactions(params: StockTransactionQueryParams) {
  const { where, error } = buildStockTransactionWhere(params);
  if (error) {
    throw error;
  }

  const rawPage = Number(params.page) || 1;
  const rawLimit = Number(params.limit) || 50;

  if (rawPage < 1) {
    throw {
      status: 400,
      code: "INVALID_PAGE",
      message: "Page parameter must be a positive integer.",
    };
  }

  const page = rawPage;
  const limit = Math.min(100, Math.max(1, rawLimit)); // Clamped to max 100
  const skip = (page - 1) * limit;

  const [transactions, total] = await Promise.all([
    prisma.stockTransaction.findMany({
      where,
      include: {
        item: {
          select: {
            id: true,
            materialRegisterSerialNo: true,
            itemCode: true,
            itemName: true,
            category: true,
            category1: true,
            category2: true,
            category3: true,
            category4: true,
            unit: true,
            location: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.stockTransaction.count({ where }),
  ]);

  const formattedData = transactions.map((t) => {
    const effectiveActualDate = t.actualTransactionDate || t.transactionDate;
    const effectiveSerial = t.materialRegisterSerialNo || t.item?.materialRegisterSerialNo || null;
    const actualDateFormatted = effectiveActualDate ? formatDDMMYYYY(effectiveActualDate) : formatDDMMYYYY(t.createdAt);

    return {
      id: t.id,
      transactionType: t.transactionType,
      item: {
        id: t.item.id,
        materialRegisterSerialNo: effectiveSerial,
        itemCode: t.item.itemCode,
        itemName: t.item.itemName,
        unit: t.item.unit,
        location: t.item.location,
      },
      materialRegisterSerialNo: effectiveSerial,
      category: t.item.category,
      category1: t.item.category1 || null,
      category2: t.item.category2 || null,
      category3: t.item.category3 || null,
      category4: t.item.category4 || null,
      quantity: t.quantity,
      unit: t.item.unit,
      previousStock: t.balanceBefore,
      newStock: t.balanceAfter,
      stockChange: t.transactionType === "IN" ? t.quantity : -t.quantity,
      reference: t.referenceNumber || null,
      issuedTo: t.issuedTo || null,
      department: t.department || null,
      remarks: t.remarks || null,
      location: t.item.location || null,
      operator: {
        id: t.createdBy,
        name: t.createdBy,
      },
      actualTransactionDate: effectiveActualDate ? effectiveActualDate.toISOString() : null,
      actualTransactionDateFormatted: actualDateFormatted,
      transactionDate: effectiveActualDate ? effectiveActualDate.toISOString() : null,
      transactionDateFormatted: actualDateFormatted,
      systemRecordedAt: t.createdAt.toISOString(),
      recordedAt: t.createdAt.toISOString(),
      timestamp: t.createdAt.toISOString(),
    };
  });

  const totalPages = total > 0 ? Math.ceil(total / limit) : 0;

  return {
    data: formattedData,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export async function exportStockTransactionsData(params: StockTransactionQueryParams) {
  const { where, error } = buildStockTransactionWhere(params);
  if (error) {
    throw error;
  }

  const transactions = await prisma.stockTransaction.findMany({
    where,
    include: {
      item: {
        select: {
          id: true,
          materialRegisterSerialNo: true,
          itemCode: true,
          itemName: true,
          category: true,
          category1: true,
          category2: true,
          category3: true,
          category4: true,
          unit: true,
          location: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return transactions;
}

/**
 * Escape CSV fields to prevent formula injection (=, +, -, @) and handle quotes/commas.
 * When isSerial=true, formats leading zero strings as ="001" to preserve leading zeroes in Excel.
 */
export function escapeCsvValue(value: any, isSerial = false): string {
  if (value === null || value === undefined) return '""';
  let str = String(value).trim();

  // Excel text preservation for numeric codes with leading zeroes (e.g. 001, 025)
  if (isSerial) {
    if (/^\d+$/.test(str) || /^0/.test(str)) {
      return `"=""${str}"""`;
    }
  } else {
    // CSV Formula Injection Prevention for non-serial columns
    if (/^[=+\-@]/.test(str)) {
      str = "'" + str;
    }
  }

  // Escape internal double quotes
  str = str.replace(/"/g, '""');
  return `"${str}"`;
}

export async function generateStockTransactionsCsv(params: StockTransactionQueryParams): Promise<string> {
  const transactions = await exportStockTransactionsData(params);

  const headers = [
    "Material Register Serial Number",
    "Transaction Type",
    "Item Name",
    "Quantity",
    "Transaction Date",
    "System Recorded At",
    "Transaction ID",
    "Item Code",
    "Unit",
    "Balance Before",
    "Balance After",
    "Reference Number",
    "Supplier / Issued To",
    "Department",
    "Location",
    "User / Operator",
    "Remarks",
  ];

  const rows = transactions.map((t) => {
    const rawDate = t.transactionDate || t.actualTransactionDate;
    const transactionDateFormatted = rawDate ? formatDDMMYYYY(rawDate) : formatDDMMYYYY(t.createdAt);
    const txTypeLabel = t.transactionType === "IN" ? "STOCK IN" : t.transactionType === "OUT" ? "STOCK OUT" : t.transactionType;
    const serialVal = t.materialRegisterSerialNo || t.item?.materialRegisterSerialNo || "";

    return [
      escapeCsvValue(serialVal, true),
      escapeCsvValue(txTypeLabel),
      escapeCsvValue(t.item?.itemName || ""),
      escapeCsvValue(t.quantity),
      escapeCsvValue(transactionDateFormatted),
      escapeCsvValue(t.createdAt.toISOString()),
      escapeCsvValue(t.id),
      escapeCsvValue(t.item?.itemCode || ""),
      escapeCsvValue(t.item?.unit || ""),
      escapeCsvValue(t.balanceBefore),
      escapeCsvValue(t.balanceAfter),
      escapeCsvValue(t.referenceNumber || ""),
      escapeCsvValue(t.issuedTo || ""),
      escapeCsvValue(t.department || ""),
      escapeCsvValue(t.item?.location || ""),
      escapeCsvValue(t.createdBy),
      escapeCsvValue(t.remarks || ""),
    ].join(",");
  });

  return [headers.map((h) => escapeCsvValue(h)).join(","), ...rows].join("\n");
}

export async function getTransactionYears(): Promise<number[]> {
  const transactions = await prisma.stockTransaction.findMany({
    select: { createdAt: true, transactionDate: true },
    orderBy: { createdAt: "desc" },
  });

  const yearSet = new Set<number>();
  for (const t of transactions) {
    if (t.transactionDate) {
      yearSet.add(t.transactionDate.getUTCFullYear());
    }
    yearSet.add(t.createdAt.getFullYear());
  }

  const years = Array.from(yearSet).sort((a, b) => b - a);
  return years.length > 0 ? years : [new Date().getFullYear()];
}
