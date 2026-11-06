import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { createVerification } from "@/lib/services/verificationService";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "verifications", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to view verifications" }, { status: 403 });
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

    const verifications = await prisma.physicalVerification.findMany({
      where: whereClause,
      include: {
        items: {
          include: {
            item: {
              select: {
                id: true,
                itemCode: true,
                itemName: true,
                unit: true,
                location: true,
                quantity: true,
                materialRegisterSerialNo: true,
              },
            },
          },
        },
        adjustments: {
          include: {
            item: {
              select: {
                id: true,
                itemCode: true,
                itemName: true,
                unit: true,
                materialRegisterSerialNo: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: verifications });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch verifications" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "verifications", "create")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to create verification" }, { status: 403 });
    }

    const body = await request.json();
    const result = await createVerification(body, {
      userId: session.userId,
      name: session.name,
      role: session.role,
    });

    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create verification" }, { status: 400 });
  }
}
