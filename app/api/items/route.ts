import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { getInventoryItems, createInventoryItem } from "@/lib/services/inventoryService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || undefined;
    const category = searchParams.get("category") || undefined;
    const category1 = searchParams.get("category1") || undefined;
    const category2 = searchParams.get("category2") || undefined;
    const category3 = searchParams.get("category3") || undefined;
    const category4 = searchParams.get("category4") || undefined;
    const category5 = searchParams.get("category5") || undefined;
    const status = searchParams.get("status") || undefined;
    const location = searchParams.get("location") || undefined;
    const fromDate = searchParams.get("fromDate") || undefined;
    const toDate = searchParams.get("toDate") || undefined;
    const datePreset = searchParams.get("datePreset") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    const result = await getInventoryItems({
      search,
      category,
      category1,
      category2,
      category3,
      category4,
      category5,
      status,
      location,
      fromDate,
      toDate,
      datePreset,
      page,
      limit,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch items" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "inventory", "create")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to add inventory items" }, { status: 403 });
    }

    const body = await request.json();
    const item = await createInventoryItem(body, { name: session.name, role: session.role, userId: session.userId });

    return NextResponse.json({ success: true, data: item });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create item" }, { status: 400 });
  }
}
