import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  extractFromExcel,
  extractFromCSV,
  extractFromImage,
} from "@/lib/services/importExtractionService";
import { matchInventoryItem } from "@/lib/services/duplicatePreventionService";
import { validateImportItemData } from "@/lib/services/sequentialImportService";

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "stock", "create")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Insufficient permissions to import stock" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const sheetName = formData.get("sheetName") as string | null;
    const columnMappingRaw = formData.get("columnMapping") as string | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided for upload." }, { status: 400 });
    }

    const fileName = file.name;
    const fileExt = fileName.split(".").pop()?.toLowerCase();
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    let columnMapping: Record<string, string> = {};
    if (columnMappingRaw) {
      try {
        columnMapping = JSON.parse(columnMappingRaw);
      } catch (e) {
        // ignore parse error
      }
    }

    let extractionResult: any = null;

    if (fileExt === "xlsx" || fileExt === "xls") {
      extractionResult = extractFromExcel(buffer, {
        sheetName: sheetName || undefined,
        columnMapping,
      });
    } else if (fileExt === "csv") {
      const csvText = buffer.toString("utf-8");
      extractionResult = extractFromCSV(csvText, { columnMapping });
    } else if (["jpg", "jpeg", "png"].includes(fileExt || "")) {
      extractionResult = await extractFromImage(buffer, fileName);
    } else {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported file type (.${fileExt}). Please upload an Excel (.xlsx), CSV (.csv), or Image (.jpg, .jpeg, .png) file.`,
        },
        { status: 400 }
      );
    }

    if (!extractionResult || extractionResult.extractedItems.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No readable data rows could be extracted from the uploaded file.",
          extractionResult,
        },
        { status: 400 }
      );
    }

    // Generate Unique Batch Number
    const countBatches = await prisma.stockImportBatch.count();
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const batchNumber = `BATCH-${dateStr}-${(countBatches + 1).toString().padStart(4, "0")}`;

    // Process matching and initial validation for each row
    const processedItems: any[] = [];
    for (const rawItem of extractionResult.extractedItems) {
      // Run intelligent duplicate prevention matcher
      const matchRes = await matchInventoryItem({
        itemCode: rawItem.itemCode,
        itemName: rawItem.itemName,
        category: rawItem.category,
        unit: rawItem.unit,
        specifications: rawItem.specifications,
        location: rawItem.location,
      });

      const initialSerial = (matchRes.bestMatch as any)?.materialRegisterSerialNo || rawItem.materialRegisterSerialNo || null;

      // Run mandatory field validation
      const valRes = await validateImportItemData({
        materialRegisterSerialNo: initialSerial,
        itemName: rawItem.itemName,
        itemCode: rawItem.itemCode,
        quantity: rawItem.quantity,
        unit: rawItem.unit,
        category: rawItem.category,
        location: rawItem.location,
        matchStatus: matchRes.matchStatus,
        targetItemId: matchRes.bestMatch?.id,
        isUnclearHandwriting: rawItem.isUnclearHandwriting,
      });

      let status = valRes.status;
      if (matchRes.matchStatus === "EXACT_CODE" && valRes.isValid) {
        status = "READY_TO_POST";
      } else if (matchRes.matchStatus === "AMBIGUOUS" || matchRes.requiresConfirmation) {
        status = "MATCH_CONFIRMATION_REQUIRED";
      } else if (!valRes.isValid) {
        status = "MISSING_REQUIRED_DATA";
      }

      processedItems.push({
        rowNumber: rawItem.rowNumber,
        sourceRef: rawItem.sourceRef,
        rawText: rawItem.rawText,
        ocrConfidence: rawItem.ocrConfidence,
        extractedItemCode: rawItem.itemCode || null,
        extractedItemName: rawItem.itemName || null,
        extractedCategory: rawItem.category || null,
        extractedQty: rawItem.quantity || null,
        extractedUnit: rawItem.unit || null,
        extractedSpecs: rawItem.specifications || null,
        extractedLocation: rawItem.location || "Pagar Substation",
        extractedSerialNo: rawItem.materialRegisterSerialNo || null,

        targetItemId: matchRes.bestMatch?.id || null,
        verifiedItemCode: matchRes.bestMatch?.itemCode || rawItem.itemCode || null,
        verifiedItemName: matchRes.bestMatch?.itemName || rawItem.itemName || null,
        verifiedCategory: matchRes.bestMatch?.category || rawItem.category || null,
        verifiedQty: rawItem.quantity || null,
        verifiedUnit: matchRes.bestMatch?.unit || rawItem.unit || null,
        verifiedLocation: matchRes.bestMatch?.location || rawItem.location || "Pagar Substation",
        verifiedSpecs: rawItem.specifications || matchRes.bestMatch?.specificationSummary || null,
        verifiedSerialNo: initialSerial,

        matchStatus: matchRes.matchStatus,
        matchConfidence: matchRes.confidence,
        matchedItemDetails: JSON.stringify({
          bestMatch: matchRes.bestMatch,
          candidates: matchRes.candidates,
          warnings: matchRes.warnings,
        }),

        status,
        validationErrors: JSON.stringify(valRes.errors),
        idempotencyKey: `${batchNumber}_ROW_${rawItem.rowNumber}`,
      });
    }

    // Persist Batch and Items in Atomic Transaction
    const batch = await prisma.$transaction(async (tx) => {
      const createdBatch = await tx.stockImportBatch.create({
        data: {
          batchNumber,
          fileName,
          fileType: extractionResult.fileType,
          sheetName: extractionResult.selectedSheet || null,
          totalRows: processedItems.length,
          isBalanceSheet: extractionResult.isStockBalanceSheet,
          status: "STAGING",
          operatorId: session.userId,
          operatorName: session.name,
        },
      });

      for (const item of processedItems) {
        await tx.stockImportItem.create({
          data: {
            ...item,
            batchId: createdBatch.id,
          },
        });
      }

      return tx.stockImportBatch.findUnique({
        where: { id: createdBatch.id },
        include: {
          items: {
            orderBy: { rowNumber: "asc" },
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      batch,
      extractionMeta: {
        sheetNames: extractionResult.sheetNames,
        selectedSheet: extractionResult.selectedSheet,
        detectedHeaders: extractionResult.detectedHeaders,
        isStockBalanceSheet: extractionResult.isStockBalanceSheet,
        balanceSheetWarning: extractionResult.balanceSheetWarning,
      },
    });
  } catch (error: any) {
    console.error("Stock import upload failed:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process stock import file." },
      { status: 500 }
    );
  }
}
