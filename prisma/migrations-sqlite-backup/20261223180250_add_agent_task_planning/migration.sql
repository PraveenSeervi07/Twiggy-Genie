-- CreateTable
CREATE TABLE "AgentTaskPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "conversationId" TEXT,
    "messageId" TEXT,
    "turnIdempotencyKey" TEXT NOT NULL,
    "goalSummary" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "maxSteps" INTEGER NOT NULL DEFAULT 6,
    "currentStepIndex" INTEGER NOT NULL DEFAULT 0,
    "replanCount" INTEGER NOT NULL DEFAULT 0,
    "failureReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    CONSTRAINT "AgentTaskPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AgentTaskPlan_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentTaskStep" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planId" TEXT NOT NULL,
    "stepIndex" INTEGER NOT NULL,
    "stepKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "toolName" TEXT,
    "dependsOnJson" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL,
    "inputSummaryJson" TEXT,
    "resultSummary" TEXT,
    "errorCode" TEXT,
    "replayed" BOOLEAN NOT NULL DEFAULT false,
    "idempotencyKey" TEXT,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    CONSTRAINT "AgentTaskStep_planId_fkey" FOREIGN KEY ("planId") REFERENCES "AgentTaskPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "AgentTaskPlan_conversationId_createdAt_idx" ON "AgentTaskPlan"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentTaskPlan_userId_status_idx" ON "AgentTaskPlan"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AgentTaskPlan_userId_turnIdempotencyKey_key" ON "AgentTaskPlan"("userId", "turnIdempotencyKey");

-- CreateIndex
CREATE INDEX "AgentTaskStep_planId_status_idx" ON "AgentTaskStep"("planId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AgentTaskStep_planId_stepIndex_key" ON "AgentTaskStep"("planId", "stepIndex");

-- CreateIndex
CREATE UNIQUE INDEX "AgentTaskStep_planId_stepKey_key" ON "AgentTaskStep"("planId", "stepKey");
