import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { generateStockTransactionsCsv } from "@/lib/services/stockTransactionService";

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
            message: "Authentication required for CSV export.",
          },
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const params = {
      search: searchParams.get("search") || undefined,
      transactionType: searchParams.get("transactionType") || undefined,
      category: searchParams.get("category") || undefined,
      category1: searchParams.get("category1") || undefined,
      category2: searchParams.get("category2") || undefined,
      category3: searchParams.get("category3") || undefined,
      category4: searchParams.get("category4") || undefined,
      itemId: searchParams.get("itemId") || undefined,
      itemCode: searchParams.get("itemCode") || undefined,
      datePreset: searchParams.get("datePreset") || undefined,
      year: searchParams.get("year") ? Number(searchParams.get("year")) : undefined,
      fromDate: searchParams.get("fromDate") || undefined,
      toDate: searchParams.get("toDate") || undefined,
    };

    const csvContent = await generateStockTransactionsCsv(params);

    let yearLabel = params.year ? params.year : new Date().getFullYear();
    if (params.datePreset === "CURRENT_YEAR") yearLabel = new Date().getFullYear();
    const filename = `NML-Electric-Stock-Ledger-${yearLabel}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: any) {
    if (err.status && err.code) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: err.code,
            message: err.message,
          },
        },
        { status: err.status }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: err.message || "Failed to generate CSV export",
        },
      },
      { status: 500 }
    );
  }
}
