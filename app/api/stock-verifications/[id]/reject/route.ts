import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { rejectVerification } from "@/lib/services/verificationService";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "verifications", "approve")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to reject verification" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { rejectionReason } = body;

    const result = await rejectVerification(params.id, rejectionReason || "Verification rejected by manager.", {
      userId: session.userId,
      name: session.name,
      role: session.role,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to reject verification" }, { status: 400 });
  }
}
