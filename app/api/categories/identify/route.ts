import { NextResponse } from "next/server";
import { identifyCategoryFromMaterialName } from "@/lib/services/categoryIdentificationService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const name = searchParams.get("name");

    if (!name || !name.trim()) {
      return NextResponse.json({ success: true, identified: null });
    }

    const identified = await identifyCategoryFromMaterialName(name.trim());
    return NextResponse.json({ success: true, identified });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to identify category" },
      { status: 500 }
    );
  }
}
