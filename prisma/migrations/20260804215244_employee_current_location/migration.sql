-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Employee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phone" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "currentStoreId" TEXT,
    "currentLatitude" REAL,
    "currentLongitude" REAL,
    "locationUpdatedAt" DATETIME,
    CONSTRAINT "Employee_currentStoreId_fkey" FOREIGN KEY ("currentStoreId") REFERENCES "Store" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Employee" ("createdAt", "id", "isActive", "name", "passwordHash", "phone", "updatedAt") SELECT "createdAt", "id", "isActive", "name", "passwordHash", "phone", "updatedAt" FROM "Employee";
DROP TABLE "Employee";
ALTER TABLE "new_Employee" RENAME TO "Employee";
CREATE UNIQUE INDEX "Employee_phone_key" ON "Employee"("phone");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
