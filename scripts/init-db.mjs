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
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
