import { createServerFn } from "@tanstack/react-start";
import { check, enum as enumType, object, optional, picklist, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { page, pageSize, validate } from "~/lib/schemas";
import { sortByAmount, transactionSorts } from "~/lib/transactionSort";
import { TransactionType } from "~/prisma/enums.ts";

const inputSchema = pipe(
  object({
    fromDate: optional(string()),
    toDate: optional(string()),
    categoryId: optional(string()),
    vendor: optional(string()),
    type: optional(enumType(TransactionType)),
    accountId: optional(string()),
    page: page(),
    pageSize: pageSize(),
    sort: optional(picklist(transactionSorts)),
  }),
  check(
    (input) =>
      Object.entries(input).some(([key, value]) => key !== "sort" && typeof value === "string"),
    "At least one filter is required",
  ),
);

export const searchTransactions = createServerFn()
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(
    async ({
      data: { fromDate, toDate, categoryId, vendor, accountId, type, page, pageSize, sort },
    }) => {
      const prisma = getPrisma();
      const where = {
        type: type ?? { not: "BALANCE_ADJUSTMENT" as const },
        ...((!!fromDate || !!toDate) && { date: { gte: fromDate, lte: toDate } }),
        ...(vendor && { vendor: { equals: vendor } }),
        ...(categoryId && { transactionCategories: { some: { categoryId } } }),
        ...(accountId && { externalTransaction: { accountId } }),
      };

      const skip = (page - 1) * pageSize;
      const dateOrder = [{ date: "desc" as const }, { createdAt: "desc" as const }];

      // Prisma can't order by an absolute value, so rank every match's amount here and load one page
      const amountPageIds =
        sort === "amount"
          ? pluck(
              sortByAmount(
                await prisma.transaction.findMany({
                  where,
                  select: { id: true, amount: true, transfer: { select: { amount: true } } },
                  orderBy: dateOrder,
                }),
                (row) => row.transfer?.amount ?? row.amount,
              ).slice(skip, skip + pageSize),
              "id",
            )
          : null;

      const [pageTransactions, total] = await Promise.all([
        prisma.transaction.findMany({
          where: amountPageIds ? { id: { in: amountPageIds } } : where,
          include: {
            transactionCategories: {
              include: { category: true },
            },
            transfer: {
              include: {
                sourceCategory: true,
                destinationCategory: true,
              },
            },
          },
          orderBy: dateOrder,
          ...(!amountPageIds && { skip, take: pageSize }),
        }),
        prisma.transaction.count({ where }),
      ]);
      const transactions = amountPageIds
        ? pageTransactions.toSorted(
            (first, second) => amountPageIds.indexOf(first.id) - amountPageIds.indexOf(second.id),
          )
        : pageTransactions;

      return {
        transactions: transactions.map((transaction) => ({
          ...transaction,
          transactionCategories: transaction.transactionCategories.map(({ amount, category }) => ({
            id: category.id,
            amount,
            name: category.name,
          })),
        })),
        total,
      };
    },
  );
