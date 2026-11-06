import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { skipImportItemRecord } from "@/lib/services/sequentialImportService";

export async function POST(
  request: Request,
  { params }: { params: { batchId: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "stock", "create")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Insufficient permissions" },
        { status: 403 }
      );
    }

    const { batchId } = params;
    const body = await request.json();
    const { itemId, reason } = body;

    if (!itemId) {
      return NextResponse.json({ success: false, error: "Missing required field: itemId" }, { status: 400 });
    }

    const result = await skipImportItemRecord(batchId, itemId, reason);

    return NextResponse.json({ success: true, item: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to skip import item." },
      { status: 400 }
    );
  }
}
