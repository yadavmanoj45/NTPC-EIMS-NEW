import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getStockTransactions } from "@/lib/services/stockTransactionService";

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
            message: "Authentication required to access stock transactions.",
          },
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const typeParam = searchParams.get("transactionType") || searchParams.get("type");
    const limitParam = searchParams.get("limit");

    const params = {
      search: searchParams.get("search") || undefined,
      transactionType: typeParam || undefined,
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
      page: searchParams.get("page") ? Number(searchParams.get("page")) : undefined,
      limit: limitParam ? Number(limitParam) : undefined,
    };

    const result = await getStockTransactions(params);

    return NextResponse.json({
      success: true,
      data: result.data,
      total: result.pagination.total,
      page: result.pagination.page,
      limit: result.pagination.limit,
      totalPages: result.pagination.totalPages,
      pagination: result.pagination,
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
          message: err.message || "Failed to fetch transactions",
        },
      },
      { status: 500 }
    );
  }
}
