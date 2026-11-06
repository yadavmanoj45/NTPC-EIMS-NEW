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

    if (!hasPermission(session.role, "returns", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const materialReturn = await prisma.materialReturn.findUnique({
      where: { id: params.id },
      include: {
        item: true,
        stockTransaction: true,
      },
    });

    if (!materialReturn) {
      return NextResponse.json({ success: false, error: "Material return record not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: materialReturn });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
