import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { validateImportItemData } from "@/lib/services/sequentialImportService";
import { matchInventoryItem } from "@/lib/services/duplicatePreventionService";

export async function PUT(
  request: Request,
  { params }: { params: { batchId: string; itemId: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { batchId, itemId } = params;
    const body = await request.json();

    const existingItem = await prisma.stockImportItem.findUnique({
      where: { id: itemId },
    });

    if (!existingItem || existingItem.batchId !== batchId) {
      return NextResponse.json({ success: false, error: "Item not found in this batch." }, { status: 404 });
    }

    if (existingItem.status === "POSTED") {
      return NextResponse.json(
        { success: false, error: "Cannot edit an item that has already been posted to inventory." },
        { status: 400 }
      );
    }

    // Prepare updated fields
    const updatedSerial = body.verifiedSerialNo !== undefined ? (body.verifiedSerialNo ? String(body.verifiedSerialNo).trim() : null) : existingItem.verifiedSerialNo;
    const updatedName = body.verifiedItemName !== undefined ? body.verifiedItemName : existingItem.verifiedItemName;
    const updatedCode = body.verifiedItemCode !== undefined ? body.verifiedItemCode : existingItem.verifiedItemCode;
    const updatedQty = body.verifiedQty !== undefined ? Number(body.verifiedQty) : existingItem.verifiedQty;
    const updatedUnit = body.verifiedUnit !== undefined ? body.verifiedUnit : existingItem.verifiedUnit;
    const updatedCat = body.verifiedCategory !== undefined ? body.verifiedCategory : existingItem.verifiedCategory;
    const updatedLoc = body.verifiedLocation !== undefined ? body.verifiedLocation : existingItem.verifiedLocation;
    const updatedSpecs = body.verifiedSpecs !== undefined ? body.verifiedSpecs : existingItem.verifiedSpecs;
    const updatedTargetId = body.targetItemId !== undefined ? body.targetItemId : existingItem.targetItemId;
    const updatedMatchStatus = body.matchStatus !== undefined ? body.matchStatus : existingItem.matchStatus;
    const updatedRefNum = body.referenceNumber !== undefined ? body.referenceNumber : existingItem.referenceNumber;
    const updatedRemarks = body.remarks !== undefined ? body.remarks : existingItem.remarks;

    // Run validation on the modified item
    const valRes = await validateImportItemData({
      materialRegisterSerialNo: updatedSerial,
      itemName: updatedName,
      itemCode: updatedCode,
      quantity: updatedQty,
      unit: updatedUnit,
      category: updatedCat,
      location: updatedLoc,
      matchStatus: updatedMatchStatus,
      targetItemId: updatedTargetId,
      isUnclearHandwriting: false, // operator confirmed/edited
    });

    let newStatus = valRes.status;
    if (valRes.isValid) {
      newStatus = "READY_TO_POST";
    }

    const updated = await prisma.stockImportItem.update({
      where: { id: itemId },
      data: {
        verifiedSerialNo: updatedSerial,
        verifiedItemName: updatedName,
        verifiedItemCode: updatedCode,
        verifiedQty: updatedQty,
        verifiedUnit: updatedUnit,
        verifiedCategory: updatedCat,
        verifiedCategory1: body.verifiedCategory1 !== undefined ? body.verifiedCategory1 : existingItem.verifiedCategory1,
        verifiedCategory2: body.verifiedCategory2 !== undefined ? body.verifiedCategory2 : existingItem.verifiedCategory2,
        verifiedLocation: updatedLoc,
        verifiedSpecs: updatedSpecs,
        targetItemId: updatedTargetId,
        matchStatus: updatedMatchStatus,
        referenceNumber: updatedRefNum,
        remarks: updatedRemarks,
        status: newStatus,
        validationErrors: JSON.stringify(valRes.errors),
      },
    });

    return NextResponse.json({
      success: true,
      item: updated,
      validation: valRes,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update import item." },
      { status: 500 }
    );
  }
}
