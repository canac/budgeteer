import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, startOfMonth } from "date-fns";
import { object } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { toISODateString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";

const inputSchema = object({
  month: monthDate(),
});

export const getBudgetTransactions = createServerFn()
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { month } }) => {
    const startDate = toISODateString(startOfMonth(month));
    const endDate = toISODateString(endOfMonth(month));

    const transactions = await getPrisma().transaction.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
        type: { not: "BALANCE_ADJUSTMENT" },
      },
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
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });

    return transactions.map((transaction) => ({
      ...transaction,
      transactionCategories: transaction.transactionCategories.map(({ amount, category }) => ({
        id: category.id,
        amount,
        name: category.name,
      })),
    }));
  });
