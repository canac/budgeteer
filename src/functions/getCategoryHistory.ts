import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, parseISO } from "date-fns";
import { boolean, object, optional, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { calculateCategoryBalance } from "~/lib/calculateBalance";
import { pluck } from "~/lib/collections";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";
import { validateCategoryDeletion } from "~/lib/validation";

const inputSchema = object({
  categoryId: string(),
  startMonth: monthDate(),
  endMonth: monthDate(),
  includeTransfers: optional(boolean(), false),
});

export const getCategoryHistory = createServerFn()
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { categoryId, startMonth, endMonth, includeTransfers } }) => {
    const prisma = getPrisma();
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw notFound();
    }

    const [transactionCategories, budgetCategories, budgetMonths, deletable, currentBalance] =
      await Promise.all([
        prisma.transactionCategory.findMany({
          where: {
            categoryId,
            transaction: {
              date: {
                gte: toISODateString(startMonth),
                lte: toISODateString(endOfMonth(endMonth)),
              },
              type: {
                in: includeTransfers ? ["TRANSACTION", "TRANSFER"] : ["TRANSACTION"],
              },
            },
          },
          include: {
            transaction: {
              include: { transfer: true },
            },
          },
          orderBy: [{ transaction: { date: "desc" } }, { transaction: { createdAt: "desc" } }],
        }),
        prisma.budgetCategory.findMany({
          where: {
            categoryId,
            budget: {
              month: {
                gte: toISOMonthString(startMonth),
                lte: toISOMonthString(endMonth),
              },
            },
          },
          orderBy: [{ budget: { month: "asc" } }],
          include: {
            budget: true,
          },
        }),
        prisma.budget.findMany({
          where: { budgetCategories: { some: { categoryId } } },
          select: { month: true },
        }),
        validateCategoryDeletion(categoryId, toISOMonthString(new Date())),
        calculateCategoryBalance({ month: new Date(), category }),
      ]);
    const startBudgetCategory = budgetCategories[0];
    if (!startBudgetCategory) {
      throw notFound();
    }

    const totalBudgeted = budgetCategories.reduce(
      (sum, budgetCategory) => sum + budgetCategory.budgetedAmount,
      0,
    );

    const totalSpent = -transactionCategories.reduce(
      (sum, transaction) => sum + transaction.amount,
      0,
    );

    const monthlyBreakdown = budgetCategories.map(({ budget, budgetedAmount }) => {
      const { month } = budget;
      const monthStart = toISODateString(parseISO(month));
      const monthEnd = toISODateString(endOfMonth(parseISO(month)));
      const spent = -transactionCategories
        .filter(({ transaction }) => transaction.date >= monthStart && transaction.date <= monthEnd)
        .reduce((sum, transaction) => sum + transaction.amount, 0);

      return {
        month,
        budgeted: budgetedAmount,
        spent,
      };
    });

    return {
      category,
      startMonth: startBudgetCategory.budget.month,
      endMonth: toISOMonthString(endMonth),
      transactions: transactionCategories.map(({ amount, transaction }) => ({
        ...transaction,
        amount,
      })),
      totalBudgeted,
      totalSpent,
      currentBalance,
      monthlyBreakdown,
      budgetMonths: pluck(budgetMonths, "month"),
      deletable,
    };
  });
