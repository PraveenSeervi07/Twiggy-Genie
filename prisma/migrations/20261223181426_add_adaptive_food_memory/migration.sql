-- CreateTable
CREATE TABLE "FoodMemoryItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'learned',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FoodMemoryItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "defaultCity" TEXT,
    "dietaryPreference" TEXT NOT NULL DEFAULT 'non_veg',
    "defaultBudgetPaise" INTEGER,
    "isDemoUser" BOOLEAN NOT NULL DEFAULT false,
    "foodMemoryConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("createdAt", "defaultBudgetPaise", "defaultCity", "dietaryPreference", "email", "id", "isDemoUser", "name", "passwordHash", "updatedAt") SELECT "createdAt", "defaultBudgetPaise", "defaultCity", "dietaryPreference", "email", "id", "isDemoUser", "name", "passwordHash", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "FoodMemoryItem_userId_category_idx" ON "FoodMemoryItem"("userId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "FoodMemoryItem_userId_category_value_key" ON "FoodMemoryItem"("userId", "category", "value");
