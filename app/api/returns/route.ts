import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { createMaterialReturn } from "@/lib/services/returnService";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "returns", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to view material returns" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const condition = searchParams.get("condition");

    const whereClause: any = {};
    if (status && status !== "ALL") {
      whereClause.status = status;
    }
    if (condition && condition !== "ALL") {
      whereClause.condition = condition;
    }

    const returns = await prisma.materialReturn.findMany({
      where: whereClause,
      include: {
        item: {
          select: {
            id: true,
            itemCode: true,
            itemName: true,
            unit: true,
            location: true,
            quantity: true,
          },
        },
        stockTransaction: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: returns });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch material returns" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "returns", "create")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to log material return" }, { status: 403 });
    }

    const body = await request.json();
    const result = await createMaterialReturn(body, {
      userId: session.userId,
      name: session.name,
      role: session.role,
    });

    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create material return" }, { status: 400 });
  }
}
