import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  request: Request,
  { params }: { params: { batchId: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { batchId } = params;

    const batch = await prisma.stockImportBatch.findUnique({
      where: { id: batchId },
      include: {
        items: {
          orderBy: { rowNumber: "asc" },
        },
      },
    });

    if (!batch) {
      return NextResponse.json({ success: false, error: "Import batch not found." }, { status: 404 });
    }

    // Compute progress stats
    const total = batch.items.length;
    const posted = batch.items.filter((i) => i.status === "POSTED").length;
    const skipped = batch.items.filter((i) => i.status === "SKIPPED").length;
    const missingData = batch.items.filter((i) => i.status === "MISSING_REQUIRED_DATA").length;
    const matchConfirmation = batch.items.filter((i) => i.status === "MATCH_CONFIRMATION_REQUIRED").length;
    const readyToPost = batch.items.filter((i) => i.status === "READY_TO_POST").length;
    const needsReview = batch.items.filter((i) => i.status === "NEEDS_REVIEW").length;
    const failed = batch.items.filter((i) => i.status === "FAILED").length;

    return NextResponse.json({
      success: true,
      batch,
      stats: {
        total,
        posted,
        skipped,
        missingData,
        matchConfirmation,
        readyToPost,
        needsReview,
        failed,
        remaining: total - posted - skipped,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to retrieve batch." },
      { status: 500 }
    );
  }
}
