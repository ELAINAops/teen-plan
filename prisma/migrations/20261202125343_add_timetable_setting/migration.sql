-- CreateTable
CREATE TABLE "TimetableSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'current',
    "periodCount" INTEGER NOT NULL DEFAULT 12,
    "updatedAt" DATETIME NOT NULL
);
