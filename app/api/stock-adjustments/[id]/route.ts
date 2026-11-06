import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "verifications", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const adjustment = await prisma.stockAdjustment.findUnique({
      where: { id: params.id },
      include: {
        item: true,
        verification: true,
        transactions: true,
      },
    });

    if (!adjustment) {
      return NextResponse.json({ success: false, error: "Stock adjustment not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: adjustment });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
