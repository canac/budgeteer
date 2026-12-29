import { createServerFn } from "@tanstack/react-start";
import invariant from "tiny-invariant";
import { toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

export interface PastMonth {
  /** YYYY-MM */
  month: string;
  /** Combined balance of the month's regular categories */
  leftovers: number;
  /** Whether every regular category is at zero */
  settled: boolean;
}

const activityKey = (month: string, categoryId: string) => `${month}:${categoryId}`;

/**
 * Lists every month before the current one that has a budget, oldest first. Balances match
 * `calculateBalances`, but the number of queries doesn't grow with the number of months.
 */
export const getPastMonths = createServerFn().handler(async (): Promise<PastMonth[]> => {
  const prisma = getPrisma();
  const currentMonth = toISOMonthString(new Date());
  const [budgets, splits, lines, adjustments] = await Promise.all([
    prisma.orm.public.Budget.where(({ month }) => month.lt(currentMonth))
      .orderBy(({ month }) => month.asc())
      .include("budgetCategories", (budgetCategories) =>
        budgetCategories
          .where(({ category }) => category.some({ accumulating: false }))
          .select("categoryId", "budgetedAmount"),
      )
      .all(),
    prisma.orm.public.TransactionCategory.where(({ category }) =>
      category.some({ accumulating: false }),
    )
      .where(({ transaction }) => transaction.some(({ date }) => date.lt(`${currentMonth}-01`)))
      .select("categoryId", "amount")
      .include("transaction", (transaction) => transaction.select("date"))
      .all(),
    prisma.orm.public.MoveLine.where(({ category }) => category.some({ accumulating: false }))
      .where(({ month }) => month.lt(currentMonth))
      .groupBy("categoryId", "month")
      .aggregate((aggregate) => ({ total: aggregate.sum("amount") })),
    prisma.orm.public.BalanceAdjustment.where(({ category }) =>
      category.some({ accumulating: false }),
    )
      .where(({ month }) => month.lt(currentMonth))
      .groupBy("categoryId", "month")
      .aggregate((aggregate) => ({ total: aggregate.sum("amount") })),
  ]);

  const activity = new Map<string, number>();
  const add = (month: string, categoryId: string, amount: number) => {
    const key = activityKey(month, categoryId);
    activity.set(key, (activity.get(key) ?? 0) + amount);
  };
  for (const { categoryId, amount, transaction } of splits) {
    invariant(transaction, "Splits have a transaction");
    add(transaction.date.slice(0, 7), categoryId, amount);
  }
  for (const { categoryId, month, total } of [...lines, ...adjustments]) {
    add(month, categoryId, total ?? 0);
  }

  return budgets.map(({ month, budgetCategories }) => {
    const balances = budgetCategories.map(
      ({ categoryId, budgetedAmount }) =>
        budgetedAmount + (activity.get(activityKey(month, categoryId)) ?? 0),
    );
    return {
      month,
      leftovers: balances.reduce((sum, balance) => sum + balance, 0),
      settled: balances.every((balance) => balance === 0),
    };
  });
});
