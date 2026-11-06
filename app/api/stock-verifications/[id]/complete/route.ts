import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { completeVerification } from "@/lib/services/verificationService";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "verifications", "approve") && !hasPermission(session.role, "verifications", "reconcile")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to complete verification" }, { status: 403 });
    }

    const result = await completeVerification(params.id, {
      userId: session.userId,
      name: session.name,
      role: session.role,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to complete verification" }, { status: 400 });
  }
}
