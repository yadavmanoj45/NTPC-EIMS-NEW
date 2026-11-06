import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || searchParams.get("search") || "";

    const where: any = {};
    if (q.trim()) {
      const term = q.trim();
      where.OR = [
        { itemCode: { contains: term, mode: "insensitive" } },
        { itemName: { contains: term, mode: "insensitive" } },
      ];
    }

    const items = await prisma.inventoryItem.findMany({
      where,
      select: {
        id: true,
        itemCode: true,
        itemName: true,
      },
      orderBy: { itemCode: "asc" },
      take: 50,
    });

    return NextResponse.json({
      success: true,
      data: items,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: err.message || "Failed to search items",
        },
      },
      { status: 500 }
    );
  }
}
