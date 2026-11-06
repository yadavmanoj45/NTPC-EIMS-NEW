import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getDashboardStats } from "@/lib/services/dashboardService";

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
            message: "Authentication required to access dashboard stats.",
          },
        },
        { status: 401 }
      );
    }

    const data = await getDashboardStats();

    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: err.message || "Failed to fetch dashboard statistics",
        },
      },
      { status: 500 }
    );
  }
}
