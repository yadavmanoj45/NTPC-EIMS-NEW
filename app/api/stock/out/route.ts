import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { processStockOut } from "@/lib/services/stockService";

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "stock", "create")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to execute Stock OUT" }, { status: 403 });
    }

    const body = await request.json();
    const result = await processStockOut(body, {
      name: session.name,
      role: session.role,
      userId: session.userId,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to process Stock OUT" }, { status: 400 });
  }
}
