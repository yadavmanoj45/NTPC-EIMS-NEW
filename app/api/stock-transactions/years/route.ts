import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getTransactionYears } from "@/lib/services/stockTransactionService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }

    const years = await getTransactionYears();
    return NextResponse.json({
      success: true,
      years,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: err.message || "Failed to fetch transaction years",
        },
      },
      { status: 500 }
    );
  }
}
