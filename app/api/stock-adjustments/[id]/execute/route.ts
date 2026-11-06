import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { executeAdjustment } from "@/lib/services/verificationService";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    // Check RBAC permission for execution/reconciliation
    if (!hasPermission(session.role, "verifications", "reconcile") && !hasPermission(session.role, "verifications", "approve")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to execute stock adjustment" }, { status: 403 });
    }

    const result = await executeAdjustment(params.id, {
      userId: session.userId,
      name: session.name,
      role: session.role,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    const message = error.message || "Failed to execute stock adjustment";
    const status = message.includes("CONFLICT") ? 409 : message.includes("STALE BASELINE") ? 409 : 400;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
