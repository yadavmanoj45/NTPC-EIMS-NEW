import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { DEFAULT_LOW_STOCK_THRESHOLD, computeStockStatus, getFullClassificationPath } from "@/lib/utils/stockStatus";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || undefined;
    const category = searchParams.get("category") || undefined;
    const location = searchParams.get("location") || undefined;
    const sortBy = searchParams.get("sortBy") || "quantity"; // quantity, itemName, itemCode, updatedAt
    const sortOrder = searchParams.get("sortOrder") === "desc" ? "desc" : "asc";
    const isExport = searchParams.get("export") === "true";
    const format = searchParams.get("format"); // 'csv' | 'json'

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = (isExport || format === "csv") ? 10000 : Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "15", 10)));
    const skip = (page - 1) * limit;

    // Strict Business Rule for LOW STOCK: 0 < quantity < 10
    const where: any = {
      quantity: {
        gt: 0,
        lt: DEFAULT_LOW_STOCK_THRESHOLD,
      },
    };

    if (category) {
      where.category = category;
    }

    if (location) {
      where.location = location;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { itemCode: { contains: q, mode: "insensitive" } },
        { itemName: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
        { category1: { contains: q, mode: "insensitive" } },
        { category2: { contains: q, mode: "insensitive" } },
        { category3: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
        { manufacturer: { contains: q, mode: "insensitive" } },
      ];
    }

    const orderBy: any = {};
    if (sortBy === "quantity") {
      orderBy.quantity = sortOrder;
    } else if (sortBy === "itemName") {
      orderBy.itemName = sortOrder;
    } else if (sortBy === "itemCode") {
      orderBy.itemCode = sortOrder;
    } else if (sortBy === "updatedAt") {
      orderBy.updatedAt = sortOrder;
    } else {
      orderBy.quantity = "asc";
    }

    const [items, total] = await Promise.all([
      prisma.inventoryItem.findMany({
        where,
        orderBy,
        skip: isExport ? undefined : skip,
        take: isExport ? undefined : limit,
        select: {
          id: true,
          itemCode: true,
          itemName: true,
          category: true,
          category1: true,
          category2: true,
          category3: true,
          category4: true,
          category5: true,
          quantity: true,
          unit: true,
          location: true,
          subLocation: true,
          manufacturer: true,
          modelNumber: true,
          minimumStock: true,
          status: true,
          updatedAt: true,
          createdAt: true,
        },
      }),
      prisma.inventoryItem.count({ where }),
    ]);

    const formattedItems = items.map((item) => ({
      ...item,
      status: computeStockStatus(item.quantity),
      fullClassificationPath: getFullClassificationPath(item),
    }));

    if (format === "csv") {
      const escapeCsvField = (val: any) => {
        if (val === null || val === undefined) return "";
        const str = String(val).trim();
        if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const headers = [
        "Item Code",
        "Item Name",
        "Category 1",
        "Category 2",
        "Category 3",
        "Full Classification Path",
        "Current Available Quantity",
        "Unit of Measurement",
        "Storage Location",
        "Manufacturer",
        "Stock Status",
        "Last Updated"
      ];

      const rows: string[] = [headers.map(escapeCsvField).join(",")];
      formattedItems.forEach((item) => {
        const lastUpdatedStr = item.updatedAt
          ? new Date(item.updatedAt).toISOString().replace("T", " ").substring(0, 19)
          : "";
        const row = [
          item.itemCode || "",
          item.itemName || "",
          item.category1 || item.category || "",
          item.category2 || "",
          item.category3 || "",
          item.fullClassificationPath || item.category || "",
          item.quantity !== undefined ? item.quantity : 0,
          item.unit || "Numbers",
          item.location || "Pagar Substation",
          item.manufacturer || "",
          item.status || "LOW_STOCK",
          lastUpdatedStr
        ];
        rows.push(row.map(escapeCsvField).join(","));
      });

      const today = new Date().toISOString().substring(0, 10);
      const csvContent = "\uFEFF" + rows.join("\r\n");

      return new Response(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="NML_Pagar_Substation_Low_Stock_${today}.csv"`
        }
      });
    }

    return NextResponse.json({
      success: true,
      items: formattedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      threshold: DEFAULT_LOW_STOCK_THRESHOLD,
    });
  } catch (error: any) {
    console.error("Low stock query error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch low stock items" },
      { status: 500 }
    );
  }
}
