import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "verifications", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to view stock adjustments" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const location = searchParams.get("location");
    const status = searchParams.get("status");

    const whereClause: any = {};
    if (location && location !== "ALL") {
      whereClause.location = location;
    }
    if (status && status !== "ALL") {
      whereClause.status = status;
    }

    const adjustments = await prisma.stockAdjustment.findMany({
      where: whereClause,
      include: {
        item: true,
        verification: {
          select: {
            id: true,
            verificationNumber: true,
            status: true,
            createdAt: true,
          },
        },
        transactions: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: adjustments });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch stock adjustments" }, { status: 500 });
  }
}
