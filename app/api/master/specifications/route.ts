import { NextResponse } from "next/server";
import { getLeafNodeSpecifications } from "@/lib/services/masterService";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const nodeId = searchParams.get("nodeId");

    if (!nodeId) {
      return NextResponse.json({ success: false, error: "nodeId query parameter is required" }, { status: 400 });
    }

    const specs = await getLeafNodeSpecifications(nodeId);
    return NextResponse.json({ success: true, data: specs });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch specifications" },
      { status: 500 }
    );
  }
}
