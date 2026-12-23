-- Each category's total per month, compared at the end to prove that no balance changed
CREATE TEMP TABLE "TotalsBefore" AS
SELECT c."categoryId", left(x."date", 7) AS "month", sum(c."amount") AS "total"
FROM "TransactionCategory" c
JOIN "Transaction" x ON x."id" = c."transactionId"
GROUP BY 1, 2;

-- CreateTable
CREATE TABLE "Move" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "leftoversMonth" TEXT,

    CONSTRAINT "Move_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MoveLine" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "amount" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "destination" BOOLEAN NOT NULL DEFAULT false,
    "moveId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "MoveLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BalanceAdjustment" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "amount" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "BalanceAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Move_leftoversMonth_key" ON "Move"("leftoversMonth");

-- CreateIndex
CREATE UNIQUE INDEX "BalanceAdjustment_categoryId_month_key" ON "BalanceAdjustment"("categoryId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "MoveLine_one_destination" ON "MoveLine"("moveId") WHERE ("destination" = true);

-- CreateIndex
CREATE INDEX "MoveLine_categoryId_month_idx" ON "MoveLine"("categoryId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "MoveLine_moveId_categoryId_month_key" ON "MoveLine"("moveId", "categoryId", "month");

-- AddForeignKey
ALTER TABLE "MoveLine" ADD CONSTRAINT "MoveLine_moveId_fkey" FOREIGN KEY ("moveId") REFERENCES "Move"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MoveLine" ADD CONSTRAINT "MoveLine_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BalanceAdjustment" ADD CONSTRAINT "BalanceAdjustment_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Copy each transfer into a move, except leftovers transfers that were rerun until nothing was left to move.
-- Fails if a month has two leftovers transfers, since only one is allowed.
INSERT INTO "Move" ("id", "createdAt", "updatedAt", "description", "leftoversMonth")
SELECT t."id", x."createdAt", x."updatedAt", x."description",
    CASE WHEN t."sourceCategoryId" IS NULL THEN left(x."date", 7) END
FROM "Transfer" t
JOIN "Transaction" x ON x."id" = t."transactionId"
WHERE EXISTS (SELECT 1 FROM "TransactionCategory" c WHERE c."transactionId" = x."id");

INSERT INTO "MoveLine" ("id", "createdAt", "updatedAt", "amount", "month", "destination", "moveId", "categoryId")
SELECT c."id", c."createdAt", c."updatedAt", c."amount", left(x."date", 7),
    c."categoryId" = t."destinationCategoryId", t."id", c."categoryId"
FROM "Transfer" t
JOIN "Transaction" x ON x."id" = t."transactionId"
JOIN "TransactionCategory" c ON c."transactionId" = x."id";

-- Leftovers that cancelled out had no destination split, but every move needs a destination line
INSERT INTO "MoveLine" ("id", "updatedAt", "amount", "month", "destination", "moveId", "categoryId")
SELECT gen_random_uuid()::text, CURRENT_TIMESTAMP, 0, m."leftoversMonth", true, m."id", t."destinationCategoryId"
FROM "Move" m
JOIN "Transfer" t ON t."id" = m."id"
WHERE NOT EXISTS (SELECT 1 FROM "MoveLine" l WHERE l."moveId" = m."id" AND l."destination");

-- Merge each category's balance adjustments for a month into one
INSERT INTO "BalanceAdjustment" ("id", "createdAt", "updatedAt", "amount", "month", "categoryId")
SELECT min(x."id"), min(x."createdAt"), max(x."updatedAt"), sum(c."amount"), left(x."date", 7), c."categoryId"
FROM "Transaction" x
JOIN "TransactionCategory" c ON c."transactionId" = x."id"
WHERE x."type" = 'BALANCE_ADJUSTMENT'
GROUP BY c."categoryId", left(x."date", 7)
HAVING sum(c."amount") <> 0;

-- Cascades to the copied splits and transfers
DELETE FROM "Transaction" WHERE "type" <> 'TRANSACTION';

-- DropForeignKey
ALTER TABLE "Transfer" DROP CONSTRAINT "Transfer_destinationCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "Transfer" DROP CONSTRAINT "Transfer_sourceCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "Transfer" DROP CONSTRAINT "Transfer_transactionId_fkey";

-- AlterTable
ALTER TABLE "Transaction" DROP COLUMN "type";

-- DropTable
DROP TABLE "Transfer";

-- DropEnum
DROP TYPE "TransactionType";

-- Undo everything if any category's total for any month changed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT "categoryId", "month", -"total" AS "amount" FROM "TotalsBefore"
      UNION ALL
      SELECT c."categoryId", left(x."date", 7), c."amount"
      FROM "TransactionCategory" c
      JOIN "Transaction" x ON x."id" = c."transactionId"
      UNION ALL
      SELECT "categoryId", "month", "amount" FROM "MoveLine"
      UNION ALL
      SELECT "categoryId", "month", "amount" FROM "BalanceAdjustment"
    ) AS "difference"
    GROUP BY "categoryId", "month"
    HAVING sum("amount") <> 0
  ) THEN
    RAISE EXCEPTION 'The moves migration changed a category total';
  END IF;
END $$;

DROP TABLE "TotalsBefore";
