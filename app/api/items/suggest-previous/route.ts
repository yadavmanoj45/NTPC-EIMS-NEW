import { NextResponse } from "next/server";
import { findSmartPreviousEntry } from "@/lib/services/previousEntrySuggestionService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const name = searchParams.get("name");

    if (!name || !name.trim()) {
      return NextResponse.json({ success: true, suggestion: null });
    }

    const suggestion = await findSmartPreviousEntry(name.trim());
    return NextResponse.json({ success: true, suggestion });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch previous entry suggestion" },
      { status: 500 }
    );
  }
}
