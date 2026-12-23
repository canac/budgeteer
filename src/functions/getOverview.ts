import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { getDaysInMonth, parseISO, subMonths } from "date-fns";
import type { BudgetInclude } from "~/prisma/models";
import { calculateBalances, sumActivity } from "~/lib/calculateBalance";
import { pluck } from "~/lib/collections";
import { toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

/**
 * Find the current month's budget, creating it if necessary.
 */
const getCurrentBudget = createServerOnlyFn(async () => {
  const prisma = getPrisma();
  const month = toISOMonthString(new Date());
  const include = {
    budgetCategories: {
      orderBy: { category: { sortOrder: "asc" } },
      include: { category: true },
    },
  } satisfies BudgetInclude;

  // Find the most recent budget
  const budget = await prisma.budget.findFirst({
    where: {
      month: { lte: month },
    },
    orderBy: { month: "desc" },
    include,
  });

  // This is the current month's budget, so return it
  if (budget?.month === month) {
    return budget;
  }

  // Clone the existing budget if any
  return prisma.budget.create({
    data: {
      month,
      income: budget?.income ?? 0,
      budgetCategories: {
        create: budget?.budgetCategories.map(({ categoryId, budgetedAmount }) => ({
          categoryId,
          budgetedAmount,
        })),
      },
    },
    include,
  });
});

export const getOverview = createServerFn().handler(async () => {
  const prisma = getPrisma();
  const budget = await getCurrentBudget();
  const flexibleCategories = budget.budgetCategories.filter(
    (budgetCategory) => budgetCategory.category.flexible,
  );
  const budgetCategories = await calculateBalances(flexibleCategories, parseISO(budget.month));

  const flexibleSpent = budgetCategories.reduce(
    (sum, budgetCategory) => sum + budgetCategory.spent,
    0,
  );
  const flexibleBudgeted = flexibleCategories.reduce(
    (sum, budgetCategory) => sum + budgetCategory.budgetedAmount,
    0,
  );

  const now = new Date();
  const totalDaysInMonth = getDaysInMonth(now);
  const dayOfMonth = now.getDate();
  const monthProgressionPercentage = dayOfMonth / totalDaysInMonth;

  // Virtual leftover category capturing all non-accumulating categories from previous months
  const [leftoverBudgeted, regularCategories] = await Promise.all([
    prisma.budgetCategory.aggregate({
      _sum: { budgetedAmount: true },
      where: {
        category: { accumulating: false },
        budget: { month: { lt: budget.month } },
      },
    }),
    prisma.category.findMany({ where: { accumulating: false }, select: { id: true } }),
  ]);
  const leftoverActivity = await sumActivity(pluck(regularCategories, "id"), {
    to: toISOMonthString(subMonths(parseISO(budget.month), 1)),
  });
  const leftoverBalance = [...leftoverActivity.values()].reduce(
    (sum, amount) => sum + amount,
    leftoverBudgeted._sum.budgetedAmount ?? 0,
  );

  return {
    month: budget.month,
    flexibleSpent,
    flexibleBudgeted,
    monthProgressionPercentage,
    categories: budgetCategories,
    income: budget.income,
    leftoverBalance,
  };
});
