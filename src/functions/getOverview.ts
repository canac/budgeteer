import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { getDaysInMonth, parseISO, subMonths } from "date-fns";
import { copyBudget, withCategories } from "~/lib/budgets";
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
    prisma.orm.public.BudgetCategory.where((budgetCategory) =>
      budgetCategory.category.some({ accumulating: false }),
    )
      .where((budgetCategory) => budgetCategory.budget.some(({ month }) => month.lt(budget.month)))
      .aggregate((aggregate) => ({ total: aggregate.sum("budgetedAmount") })),
    prisma.orm.public.Category.where({ accumulating: false }).select("id").all(),
  ]);
  const leftoverActivity = await sumActivity(pluck(regularCategories, "id"), {
    to: toISOMonthString(subMonths(parseISO(budget.month), 1)),
  });
  const leftoverBalance = [...leftoverActivity.values()].reduce(
    (sum, amount) => sum + amount,
    leftoverBudgeted.total ?? 0,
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
