-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Course" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startPeriod" INTEGER NOT NULL,
    "endPeriod" INTEGER NOT NULL,
    "weeks" TEXT,
    "room" TEXT,
    "teacher" TEXT,
    "color" TEXT NOT NULL DEFAULT 'violet',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Course" ("createdAt", "endPeriod", "id", "name", "room", "startPeriod", "teacher", "updatedAt", "weekday", "weeks") SELECT "createdAt", "endPeriod", "id", "name", "room", "startPeriod", "teacher", "updatedAt", "weekday", "weeks" FROM "Course";
DROP TABLE "Course";
ALTER TABLE "new_Course" RENAME TO "Course";
CREATE INDEX "Course_weekday_startPeriod_idx" ON "Course"("weekday", "startPeriod");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
