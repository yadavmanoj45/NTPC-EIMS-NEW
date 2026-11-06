import { prisma } from "@/lib/db/prisma";
import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/lib/utils/stockStatus";

export function getStartOfTodayInIndia(): Date {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(now);
  let year = now.getFullYear();
  let month = now.getMonth();
  let day = now.getDate();

  for (const part of parts) {
    if (part.type === "year") year = parseInt(part.value, 10);
    if (part.type === "month") month = parseInt(part.value, 10) - 1;
    if (part.type === "day") day = parseInt(part.value, 10);
  }

  // UTC equivalent for 00:00:00 IST (UTC + 5:30)
  const startOfDayUTC = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
  startOfDayUTC.setMinutes(startOfDayUTC.getMinutes() - 330);
  return startOfDayUTC;
}

export async function getDashboardStats() {
  const startOfToday = getStartOfTodayInIndia();

  const [
    totalItems,
    aggregateQuantity,
    lowStockCount,
    outOfStockCount,
    stockInToday,
    stockOutToday,
    totalTransactions,
    pendingApprovals,
    itemsForCategory,
    topItemsList,
    recentTransactions,
  ] = await Promise.all([
    // 1. Total Master Items Count
    prisma.inventoryItem.count(),

    // 2. Authoritative Sum of Stock Quantities across all items
    prisma.inventoryItem.aggregate({
      _sum: { quantity: true },
    }),

    // 3. Low Stock Items Count (0 < quantity < 10)
    prisma.inventoryItem.count({
      where: {
        quantity: { gt: 0, lt: DEFAULT_LOW_STOCK_THRESHOLD },
      },
    }),

    // 4. Out of Stock Items Count (quantity = 0)
    prisma.inventoryItem.count({
      where: {
        quantity: 0,
      },
    }),

    // 5. Stock IN Transactions Count Created Today
    prisma.stockTransaction.count({
      where: {
        transactionType: "IN",
        createdAt: { gte: startOfToday },
      },
    }),

    // 6. Stock OUT Transactions Count Created Today
    prisma.stockTransaction.count({
      where: {
        transactionType: "OUT",
        createdAt: { gte: startOfToday },
      },
    }),

    // 7. Total Stock Transaction Logs Count
    prisma.stockTransaction.count(),

    // 8. Pending Registrations Count
    prisma.pendingRegistration.count({
      where: { status: "PENDING" },
    }),

    // 9. All Items for Category Distribution Chart
    prisma.inventoryItem.findMany({
      select: { category: true },
    }),

    // 10. Top Mandatory Electrical Materials by Stock Quantity / Key Items
    prisma.inventoryItem.findMany({
      select: {
        id: true,
        itemCode: true,
        itemName: true,
        category: true,
        quantity: true,
        unit: true,
        materialRegisterSerialNo: true,
      },
      orderBy: { quantity: "desc" },
      take: 8,
    }),

    // 11. Top 5 Recent Stock Transactions Preview (Newest first)
    prisma.stockTransaction.findMany({
      include: {
        item: {
          select: {
            id: true,
            itemCode: true,
            itemName: true,
            category: true,
            materialRegisterSerialNo: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  // Category Distribution Map
  const catMap: Record<string, number> = {};
  itemsForCategory.forEach((item) => {
    const c = item.category || "Uncategorized";
    catMap[c] = (catMap[c] || 0) + 1;
  });
  const categoryData = Object.entries(catMap).map(([name, value]) => ({ name, value }));

  // Mandatory Electrical Materials Data for Bar Graph
  const mandatoryMaterialData = topItemsList.map((item) => ({
    name: item.itemName.length > 20 ? item.itemName.substring(0, 18) + "..." : item.itemName,
    fullName: item.itemName,
    itemCode: item.itemCode,
    category: item.category,
    quantity: item.quantity,
    unit: item.unit,
    materialRegisterSerialNo: item.materialRegisterSerialNo,
  }));

  // Formatted Recent Transactions matching uniform response contract
  const formattedRecentTransactions = recentTransactions.map((tx) => ({
    id: tx.id,
    transactionType: tx.transactionType,
    item: {
      id: tx.item?.id || "",
      itemCode: tx.item?.itemCode || "N/A",
      itemName: tx.item?.itemName || "Unknown Material",
      materialRegisterSerialNo: tx.item?.materialRegisterSerialNo || null,
    },
    category: tx.item?.category || "",
    quantity: tx.quantity,
    previousStock: tx.balanceBefore,
    newStock: tx.balanceAfter,
    balanceBefore: tx.balanceBefore,
    balanceAfter: tx.balanceAfter,
    reference: tx.referenceNumber || null,
    referenceNumber: tx.referenceNumber || null,
    issuedTo: tx.issuedTo || null,
    createdBy: tx.createdBy,
    operator: {
      id: tx.createdBy,
      name: tx.createdBy,
    },
    timestamp: tx.createdAt.toISOString(),
    createdAt: tx.createdAt.toISOString(),
  }));

  return {
    stats: {
      totalItems,
      totalQuantity: Math.round((aggregateQuantity._sum.quantity || 0) * 100) / 100,
      lowStockCount,
      outOfStockCount,
      stockInToday,
      stockOutToday,
      totalTransactions,
      pendingApprovals,
    },
    categoryData,
    mandatoryMaterialData,
    recentTransactions: formattedRecentTransactions,
  };
}
