import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { checkMaterialRegisterSerialDuplicate } from "@/lib/services/inventoryService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const serial = searchParams.get("serial") || "";
    const category = searchParams.get("category") || "";
    const excludeId = searchParams.get("excludeId") || undefined;

    if (!serial.trim()) {
      return NextResponse.json({ success: true, isDuplicate: false });
    }

    const result = await checkMaterialRegisterSerialDuplicate(serial, category, excludeId);
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to check serial duplicate" },
      { status: 500 }
    );
  }
}
