import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { verifyMaterialReturn } from "@/lib/services/returnService";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "returns", "verify") && !hasPermission(session.role, "returns", "approve")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to inspect material return" }, { status: 403 });
    }

    const body = await request.json();
    const { action, remarks } = body;

    if (!action || !["RETURN_TO_STOCK", "SCRAP", "REJECT"].includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid action. Must be RETURN_TO_STOCK, SCRAP, or REJECT." }, { status: 400 });
    }

    const result = await verifyMaterialReturn(
      params.id,
      { action, remarks },
      {
        userId: session.userId,
        name: session.name,
        role: session.role,
      }
    );

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to inspect material return" }, { status: 400 });
  }
}
