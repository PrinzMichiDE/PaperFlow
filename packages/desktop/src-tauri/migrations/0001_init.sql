-- CreateTable
CREATE TABLE IF NOT EXISTS "Profile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "config" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProcessedFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fileHash" TEXT NOT NULL UNIQUE,
    "originalPath" TEXT NOT NULL,
    "newPath" TEXT NOT NULL,
    "processedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "profileId" TEXT,
    CONSTRAINT "ProcessedFile_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "Settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL UNIQUE,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LogEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "level" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" TEXT,
    "profileId" TEXT
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Profile_name_idx" ON "Profile"("name");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProcessedFile_fileHash_idx" ON "ProcessedFile"("fileHash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProcessedFile_profileId_idx" ON "ProcessedFile"("profileId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProcessedFile_processedAt_idx" ON "ProcessedFile"("processedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Settings_key_idx" ON "Settings"("key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LogEntry_timestamp_idx" ON "LogEntry"("timestamp");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LogEntry_level_idx" ON "LogEntry"("level");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LogEntry_profileId_idx" ON "LogEntry"("profileId");
