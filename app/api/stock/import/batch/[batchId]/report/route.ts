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

    const reportRows = batch.items.map((item) => ({
      rowNumber: item.rowNumber,
      sourceRef: item.sourceRef,
      materialRegisterSerialNo: item.verifiedSerialNo || item.extractedSerialNo || null,
      rawText: item.rawText,
      itemCode: item.verifiedItemCode || item.extractedItemCode,
      itemName: item.verifiedItemName || item.extractedItemName,
      category: item.verifiedCategory || item.extractedCategory,
      quantity: item.verifiedQty ?? item.extractedQty,
      unit: item.verifiedUnit || item.extractedUnit,
      location: item.verifiedLocation || item.extractedLocation,
      status: item.status,
      matchStatus: item.matchStatus,
      transactionId: item.transactionId,
      balanceBefore: item.balanceBefore,
      balanceAfter: item.balanceAfter,
      postedAt: item.postedAt ? item.postedAt.toISOString() : null,
      remarks: item.remarks,
    }));

    return NextResponse.json({
      success: true,
      batchNumber: batch.batchNumber,
      fileName: batch.fileName,
      fileType: batch.fileType,
      operatorName: batch.operatorName,
      createdAt: batch.createdAt.toISOString(),
      summary: {
        total: batch.items.length,
        posted: batch.items.filter((i) => i.status === "POSTED").length,
        skipped: batch.items.filter((i) => i.status === "SKIPPED").length,
        failed: batch.items.filter((i) => i.status === "FAILED").length,
        pending: batch.items.filter((i) => !["POSTED", "SKIPPED", "FAILED"].includes(i.status)).length,
      },
      rows: reportRows,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate batch report." },
      { status: 500 }
    );
  }
}
