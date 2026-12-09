import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, startOfMonth } from "date-fns";
import { object, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { calculateCategoryBalance, calculateCategoryStartingBalance } from "~/lib/calculateBalance";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";
import { validateCategoryDeletion } from "~/lib/validation";

const inputSchema = object({
  month: monthDate(),
  categoryId: string(),
});

export const getBudgetCategory = createServerFn()
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { month, categoryId } }) => {
    const prisma = getPrisma();
    const monthString = toISOMonthString(month);
    const category = await prisma.category.findUnique({
      where: {
        id: categoryId,
        OR: [{ deletedMonth: null }, { deletedMonth: { gt: monthString } }],
      },
      include: {
        budgetCategories: {
          where: {
            budget: { month: monthString },
          },
          include: {
            budget: true,
          },
        },
      },
    });
    const budgetCategory = category?.budgetCategories[0];
    if (!budgetCategory) {
      throw notFound();
    }

    const transactionCategories = await prisma.transactionCategory.findMany({
      where: {
        categoryId,
        transaction: {
          date: {
            gte: toISODateString(startOfMonth(month)),
            lte: toISODateString(endOfMonth(month)),
          },
        },
      },
      include: {
        transaction: {
          include: { transfer: true },
        },
      },
      orderBy: [{ transaction: { date: "desc" } }, { transaction: { createdAt: "desc" } }],
    });

    return {
      category,
      budgetCategory,
      currentBalance: await calculateCategoryBalance({ month, category }),
      startingBalance: await calculateCategoryStartingBalance({ month, category }),
      transactionTotal: transactionCategories.reduce(
        (total, transaction) => total + transaction.amount,
        0,
      ),
      transactions: transactionCategories.map(({ amount, transaction }) => ({
        ...transaction,
        amount,
      })),
      month,
      deletable: await validateCategoryDeletion(categoryId, monthString),
    };
  });
