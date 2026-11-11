-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN "materialRegisterSerialNo" TEXT;

-- AlterTable
ALTER TABLE "StockTransaction" ADD COLUMN "actualTransactionDate" TIMESTAMP(3);
ALTER TABLE "StockTransaction" ADD COLUMN "materialRegisterSerialNo" TEXT;

-- CreateTable
CREATE TABLE "StockImportBatch" (
    "id" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "sheetName" TEXT,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "processedRows" INTEGER NOT NULL DEFAULT 0,
    "postedRows" INTEGER NOT NULL DEFAULT 0,
    "skippedRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'STAGING',
    "isBalanceSheet" BOOLEAN NOT NULL DEFAULT false,
    "operatorId" TEXT,
    "operatorName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockImportItem" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "sourceRef" TEXT,
    "rawText" TEXT,
    "ocrConfidence" DOUBLE PRECISION,
    "extractedItemCode" TEXT,
    "extractedItemName" TEXT,
    "extractedCategory" TEXT,
    "extractedQty" DOUBLE PRECISION,
    "extractedUnit" TEXT,
    "extractedSpecs" TEXT,
    "extractedLocation" TEXT,
    "extractedSerialNo" TEXT,
    "targetItemId" TEXT,
    "verifiedItemCode" TEXT,
    "verifiedItemName" TEXT,
    "verifiedCategory" TEXT,
    "verifiedCategory1" TEXT,
    "verifiedCategory2" TEXT,
    "verifiedCategory3" TEXT,
    "verifiedCategory4" TEXT,
    "verifiedCategory5" TEXT,
    "verifiedQty" DOUBLE PRECISION,
    "verifiedUnit" TEXT,
    "verifiedLocation" TEXT,
    "verifiedSpecs" TEXT,
    "verifiedSerialNo" TEXT,
    "referenceNumber" TEXT,
    "remarks" TEXT,
    "matchStatus" TEXT NOT NULL DEFAULT 'UNMATCHED',
    "matchConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "matchedItemDetails" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    "validationErrors" TEXT,
    "transactionId" TEXT,
    "balanceBefore" DOUBLE PRECISION,
    "balanceAfter" DOUBLE PRECISION,
    "idempotencyKey" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockImportItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InventoryItem_materialRegisterSerialNo_idx" ON "InventoryItem"("materialRegisterSerialNo");

-- CreateIndex
CREATE INDEX "StockTransaction_actualTransactionDate_idx" ON "StockTransaction"("actualTransactionDate");

-- CreateIndex
CREATE INDEX "StockTransaction_materialRegisterSerialNo_idx" ON "StockTransaction"("materialRegisterSerialNo");

-- CreateIndex
CREATE UNIQUE INDEX "StockImportBatch_batchNumber_key" ON "StockImportBatch"("batchNumber");

-- CreateIndex
CREATE INDEX "StockImportBatch_status_idx" ON "StockImportBatch"("status");

-- CreateIndex
CREATE INDEX "StockImportBatch_createdAt_idx" ON "StockImportBatch"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StockImportItem_idempotencyKey_key" ON "StockImportItem"("idempotencyKey");

-- CreateIndex
CREATE INDEX "StockImportItem_batchId_idx" ON "StockImportItem"("batchId");

-- CreateIndex
CREATE INDEX "StockImportItem_status_idx" ON "StockImportItem"("status");

-- CreateIndex
CREATE INDEX "StockImportItem_idempotencyKey_idx" ON "StockImportItem"("idempotencyKey");

-- CreateIndex
CREATE INDEX "StockImportItem_verifiedSerialNo_idx" ON "StockImportItem"("verifiedSerialNo");

-- AddForeignKey
ALTER TABLE "StockImportItem" ADD CONSTRAINT "StockImportItem_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "StockImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
