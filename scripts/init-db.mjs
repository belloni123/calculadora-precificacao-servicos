import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.join(__dirname, "..", "prisma", "init.sql");
const prisma = new PrismaClient();

function splitStatements(sql) {
  return sql
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function main() {
  const sql = await readFile(sqlPath, "utf8");
  for (const statement of splitStatements(sql)) {
    await prisma.$executeRawUnsafe(statement);
  }

  const userColumns = await prisma.$queryRawUnsafe('PRAGMA table_info("User")');
  if (!userColumns.some((column) => column.name === "tutorialPromptSeenAt")) {
    await prisma.$executeRawUnsafe('ALTER TABLE "User" ADD COLUMN "tutorialPromptSeenAt" DATETIME');
  }
  await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS "User_lastLoginAt_idx" ON "User"("lastLoginAt")');

  const quoteColumns = await prisma.$queryRawUnsafe('PRAGMA table_info("ServiceQuote")');
  const quoteColumnNames = new Set(quoteColumns.map((column) => column.name));
  if (!quoteColumnNames.has("grossPrice")) {
    await prisma.$executeRawUnsafe('ALTER TABLE "ServiceQuote" ADD COLUMN "grossPrice" REAL NOT NULL DEFAULT 0');
  }
  if (!quoteColumnNames.has("description")) {
    await prisma.$executeRawUnsafe('ALTER TABLE "ServiceQuote" ADD COLUMN "description" TEXT NOT NULL DEFAULT \'\'');
  }
  if (!quoteColumnNames.has("discountType")) {
    await prisma.$executeRawUnsafe('ALTER TABLE "ServiceQuote" ADD COLUMN "discountType" TEXT NOT NULL DEFAULT \'NONE\'');
  }
  if (!quoteColumnNames.has("discountValue")) {
    await prisma.$executeRawUnsafe('ALTER TABLE "ServiceQuote" ADD COLUMN "discountValue" REAL NOT NULL DEFAULT 0');
  }
  if (!quoteColumnNames.has("discountAmount")) {
    await prisma.$executeRawUnsafe('ALTER TABLE "ServiceQuote" ADD COLUMN "discountAmount" REAL NOT NULL DEFAULT 0');
  }
  await prisma.$executeRawUnsafe(
    'UPDATE "ServiceQuote" SET "grossPrice" = "finalPrice" WHERE "grossPrice" = 0 AND "finalPrice" > 0'
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
