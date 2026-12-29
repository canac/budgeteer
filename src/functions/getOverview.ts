import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { getDaysInMonth, parseISO } from "date-fns";
import { copyBudget, withCategories } from "~/lib/budgets";
import { calculateBalances } from "~/lib/calculateBalance";
import { toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

/**
 * Find the current month's budget, creating it if necessary.
 */
const getCurrentBudget = createServerOnlyFn(async () => {
  const prisma = getPrisma();
  const month = toISOMonthString(new Date());

  // Find the most recent budget
  const budget = await prisma.orm.public.Budget.where((budget) => budget.month.lte(month))
    .orderBy((budget) => budget.month.desc())
    .with(withCategories)
    .first();

  // This is the current month's budget, so return it
  if (budget?.month === month) {
    return budget;
  }

  // Clone the existing budget if any
  return copyBudget(budget ?? { income: 0, budgetCategories: [] }, month);
});

export const getOverview = createServerFn().handler(async () => {
  const budget = await getCurrentBudget();
  const flexibleCategories = budget.budgetCategories.filter(
    (budgetCategory) => budgetCategory.category.flexible,
  );
  const balances = await calculateBalances(flexibleCategories, parseISO(budget.month));
  const categories = balances.map((budgetCategory) => ({
    ...budgetCategory,
    // Unlike the budgeted amount, this includes what a fund carried in from earlier months
    available: budgetCategory.balance + budgetCategory.spent,
  }));

  const flexibleSpent = categories.reduce((sum, { spent }) => sum + spent, 0);
  const flexibleAvailable = categories.reduce((sum, { available }) => sum + available, 0);

  const now = new Date();
  const totalDaysInMonth = getDaysInMonth(now);
  const dayOfMonth = now.getDate();
  const monthProgressionPercentage = dayOfMonth / totalDaysInMonth;

  return {
    month: budget.month,
    flexibleSpent,
    flexibleAvailable,
    monthProgressionPercentage,
    categories,
    income: budget.income,
  };
});
