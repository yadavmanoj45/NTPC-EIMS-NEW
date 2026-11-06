-- DropIndex
DROP INDEX IF EXISTS "InventoryItem_itemCode_key";

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InventoryItem_itemCode_location_key" ON "InventoryItem"("itemCode", "location");

-- AlterTable
ALTER TABLE "TransferItem" ADD COLUMN IF NOT EXISTS "dispatchedQty" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "TransferItem" ADD COLUMN IF NOT EXISTS "receivedQty" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "PhysicalVerification" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
ALTER TABLE "PhysicalVerification" ADD COLUMN IF NOT EXISTS "startedBy" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PhysicalVerification" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;

-- AlterTable
ALTER TABLE "PhysicalVerificationItem" ADD COLUMN IF NOT EXISTS "unit" TEXT;

-- AlterTable
ALTER TABLE "StockTransaction" ADD COLUMN IF NOT EXISTS "adjustmentId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "StockAdjustment" (
    "id" TEXT NOT NULL,
    "adjustmentNumber" TEXT NOT NULL,
    "verificationId" TEXT,
    "verificationItemId" TEXT,
    "itemId" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "systemQty" DOUBLE PRECISION NOT NULL,
    "physicalQty" DOUBLE PRECISION NOT NULL,
    "adjustmentQty" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "requestedBy" TEXT NOT NULL,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedBy" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "StockAdjustment_adjustmentNumber_key" ON "StockAdjustment"("adjustmentNumber");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StockAdjustment_verificationId_idx" ON "StockAdjustment"("verificationId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StockAdjustment_itemId_idx" ON "StockAdjustment"("itemId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StockAdjustment_location_idx" ON "StockAdjustment"("location");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StockAdjustment_status_idx" ON "StockAdjustment"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StockAdjustment_createdAt_idx" ON "StockAdjustment"("createdAt");

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StockAdjustment_verificationId_fkey') THEN
        ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "PhysicalVerification"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StockAdjustment_verificationItemId_fkey') THEN
        ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_verificationItemId_fkey" FOREIGN KEY ("verificationItemId") REFERENCES "PhysicalVerificationItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StockAdjustment_itemId_fkey') THEN
        ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StockTransaction_adjustmentId_fkey') THEN
        ALTER TABLE "StockTransaction" ADD CONSTRAINT "StockTransaction_adjustmentId_fkey" FOREIGN KEY ("adjustmentId") REFERENCES "StockAdjustment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
