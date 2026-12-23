-- AlterTable
ALTER TABLE "OrderConfirmation" ADD COLUMN "invalidatedAt" DATETIME;
ALTER TABLE "OrderConfirmation" ADD COLUMN "invalidationReason" TEXT;

-- CreateIndex
CREATE INDEX "OrderConfirmation_userId_usedAt_invalidatedAt_idx" ON "OrderConfirmation"("userId", "usedAt", "invalidatedAt");
