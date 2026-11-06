import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const units = await prisma.unitMaster.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });

    const formattedUnits = units.map((u) => ({
      ...u,
      label: u.symbol ? `${u.symbol.toUpperCase()} – ${u.name}` : u.name,
    }));

    return NextResponse.json({
      success: true,
      data: formattedUnits,
      units: formattedUnits,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch unit masters" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const { name, symbol } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ success: false, error: "Unit name is required" }, { status: 400 });
    }

    const created = await prisma.unitMaster.create({
      data: {
        name: name.trim(),
        symbol: symbol ? symbol.trim() : name.trim(),
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create unit master" }, { status: 500 });
  }
}
