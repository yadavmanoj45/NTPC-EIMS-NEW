import { NextResponse } from "next/server";
import { getTopCategories, getChildrenOfNode, getCategoryTree } from "@/lib/services/masterService";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get("parentId");
    const full = searchParams.get("full");

    if (full === "true") {
      const tree = await getCategoryTree();
      return NextResponse.json({ success: true, data: tree });
    }

    if (parentId) {
      const children = await getChildrenOfNode(parentId);
      return NextResponse.json({ success: true, data: children });
    }

    const topCats = await getTopCategories();
    return NextResponse.json({ success: true, data: topCats });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch master category tree" },
      { status: 500 }
    );
  }
}
