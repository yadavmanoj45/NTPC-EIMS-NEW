import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { postImportItemTransaction } from "@/lib/services/sequentialImportService";
import { prisma } from "@/lib/db/prisma";

export async function POST(
  request: Request,
  { params }: { params: { batchId: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "stock", "create")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Insufficient permissions to post Stock IN transactions" },
        { status: 403 }
      );
    }

    const { batchId } = params;
    const body = await request.json();
    const { itemId, itemIds, confirmNewItem, transactionDate, postAllApproved } = body;

    // Handle bulk posting of all approved/selected items
    if (postAllApproved || (Array.isArray(itemIds) && itemIds.length > 0)) {
      let targetIds = itemIds;
      if (postAllApproved) {
        const readyItems = await prisma.stockImportItem.findMany({
          where: {
            batchId,
            status: { in: ["READY_TO_POST", "MATCH_CONFIRMATION_REQUIRED", "NEEDS_REVIEW"] },
          },
          select: { id: true },
          orderBy: { rowNumber: "asc" },
        });
        targetIds = readyItems.map((i: { id: string }) => i.id);
      }

      const results: any[] = [];
      const errors: string[] = [];

      for (const id of targetIds) {
        try {
          const res = await postImportItemTransaction({
            batchId,
            itemId: id,
            userSession: {
              name: session.name,
              role: session.role,
              userId: session.userId,
            },
            confirmNewItem: !!confirmNewItem,
            transactionDate,
          });
          results.push(res);
        } catch (e: any) {
          errors.push(`Item ID ${id}: ${e.message}`);
        }
      }

      return NextResponse.json({
        success: errors.length === 0,
        postedCount: results.length,
        results,
        errors: errors.length > 0 ? errors : undefined,
        message: `Successfully posted ${results.length} item(s) to stock ledger.`,
      });
    }

    if (!itemId) {
      return NextResponse.json({ success: false, error: "Missing required field: itemId" }, { status: 400 });
    }

    const result = await postImportItemTransaction({
      batchId,
      itemId,
      userSession: {
        name: session.name,
        role: session.role,
        userId: session.userId,
      },
      confirmNewItem: !!confirmNewItem,
      transactionDate,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Post import item failed:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to post import item transaction." },
      { status: 400 }
    );
  }
}
