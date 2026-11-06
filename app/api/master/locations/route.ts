import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    // 1. Fetch location masters from database
    const masterLocations = await prisma.locationMaster.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });

    // 2. Fetch distinct locations from existing inventory items
    const inventoryLocations = await prisma.inventoryItem.findMany({
      select: { location: true },
      distinct: ["location"],
    });

    const locationSet = new Map<string, { id: string; name: string; isActive: boolean }>();

    // Add master locations
    for (const loc of masterLocations) {
      locationSet.set(loc.name.trim(), { id: loc.id, name: loc.name.trim(), isActive: loc.isActive });
    }

    // Add distinct item locations if not already present
    for (const invLoc of inventoryLocations) {
      if (invLoc.location && invLoc.location.trim()) {
        const name = invLoc.location.trim();
        if (!locationSet.has(name)) {
          locationSet.set(name, { id: `inv-${name}`, name, isActive: true });
        }
      }
    }

    const data = Array.from(locationSet.values()).sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch locations" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const { name } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ success: false, error: "Location name is required" }, { status: 400 });
    }

    const created = await prisma.locationMaster.create({
      data: {
        name: name.trim(),
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create location master" }, { status: 500 });
  }
}
