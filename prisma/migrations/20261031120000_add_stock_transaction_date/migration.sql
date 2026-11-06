-- AlterTable
ALTER TABLE "StockTransaction" ADD COLUMN "transactionDate" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "StockTransaction_transactionDate_idx" ON "StockTransaction"("transactionDate");
