-- CreateTable
CREATE TABLE "AiIdempotencyRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "resultJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "AiIdempotencyRecord_createdAt_idx" ON "AiIdempotencyRecord"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AiIdempotencyRecord_userId_idempotencyKey_key" ON "AiIdempotencyRecord"("userId", "idempotencyKey");
