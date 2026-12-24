import { and } from "@prisma/orm-postgres/orm-client";
import { partition } from "@std/collections";
import { endOfMonth, parseISO, subMonths } from "date-fns";
import type { BudgetCategory, Category } from "~/lib/models";
import { find, pluck } from "~/lib/collections";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

type BudgetCategoryWithCategory = Pick<BudgetCategory, "categoryId"> & {
  category: Pick<Category, "accumulating">;
};

interface BalanceFields {
  spent: number;
  balance: number;
}

/**
 * Sums each category's transaction splits, move lines and balance adjustments that count toward
 * months `from` through `to` (YYYY-MM, inclusive). Omitting `from` sums all history.
 */
export async function sumActivity(
  categoryIds: string[],
  { from, to }: { from?: string; to: string },
): Promise<Map<string, number>> {
  const prisma = getPrisma();
  const [splits, lines, adjustments] = await Promise.all([
    prisma.orm.public.TransactionCategory.where(({ categoryId }) => categoryId.in(categoryIds))
      .where(({ transaction }) =>
        transaction.some(({ date }) =>
          and(
            ...(from === undefined ? [] : [date.gte(toISODateString(parseISO(from)))]),
            date.lte(toISODateString(endOfMonth(parseISO(to)))),
          ),
        ),
      )
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ total: aggregate.sum("amount") })),
    prisma.orm.public.MoveLine.where(({ categoryId }) => categoryId.in(categoryIds))
      .with((query) => from !== undefined && query.where(({ month }) => month.gte(from)))
      .where(({ month }) => month.lte(to))
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ total: aggregate.sum("amount") })),
    prisma.orm.public.BalanceAdjustment.where(({ categoryId }) => categoryId.in(categoryIds))
      .with((query) => from !== undefined && query.where(({ month }) => month.gte(from)))
      .where(({ month }) => month.lte(to))
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ total: aggregate.sum("amount") })),
  ]);

  const totals = new Map<string, number>();
  for (const { categoryId, total } of [...splits, ...lines, ...adjustments]) {
    totals.set(categoryId, (totals.get(categoryId) ?? 0) + (total ?? 0));
  }
  return totals;
}

export async function calculateBalances<BC extends BudgetCategoryWithCategory>(
  budgetCategories: BC[],
  month: Date,
): Promise<Array<BC & BalanceFields>> {
  const prisma = getPrisma();
  const monthString = toISOMonthString(month);

  const [fundCategories, regularCategories] = partition(
    budgetCategories,
    ({ category }) => category.accumulating,
  );
  const fundCategoryIds = pluck(fundCategories, "categoryId");
  const regularCategoryIds = pluck(regularCategories, "categoryId");

  const [monthTotals, fundTotals, regularBudgeted, fundBudgeted] = await Promise.all([
    sumActivity(pluck(budgetCategories, "categoryId"), { from: monthString, to: monthString }),
    sumActivity(fundCategoryIds, { to: monthString }),
    prisma.orm.public.BudgetCategory.where(({ categoryId }) => categoryId.in(regularCategoryIds))
      .where(({ budget }) => budget.some({ month: monthString }))
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ total: aggregate.sum("budgetedAmount") })),
    prisma.orm.public.BudgetCategory.where(({ categoryId }) => categoryId.in(fundCategoryIds))
      .where(({ budget }) => budget.some(({ month }) => month.lte(monthString)))
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ total: aggregate.sum("budgetedAmount") })),
  ]);

  return budgetCategories.map((budgetCategory) => {
    const { categoryId } = budgetCategory;
    const isCategoryFund = budgetCategory.category.accumulating;
    const monthTotal = monthTotals.get(categoryId) ?? 0;
    const activityTotal = isCategoryFund ? (fundTotals.get(categoryId) ?? 0) : monthTotal;
    const budgeted =
      find(isCategoryFund ? fundBudgeted : regularBudgeted, "categoryId", categoryId)?.total ?? 0;

    return {
      ...budgetCategory,
      spent: monthTotal === 0 ? 0 : -monthTotal,
      balance: budgeted + activityTotal,
    } satisfies BC & BalanceFields;
  });
}

async function getTotalBudgetedAmount({
  month,
  category,
}: {
  month: string;
  category: Pick<Category, "id" | "accumulating">;
}): Promise<number> {
  const { total } = await getPrisma()
    .orm.public.BudgetCategory.where({ categoryId: category.id })
    .where(({ budget }) =>
      budget.some((row) => (category.accumulating ? row.month.lte(month) : row.month.eq(month))),
    )
    .aggregate((aggregate) => ({ total: aggregate.sum("budgetedAmount") }));
  return total ?? 0;
}

export async function calculateCategoryBalance({
  month,
  category,
}: {
  month: Date;
  category: Pick<Category, "id" | "accumulating">;
}): Promise<number> {
  const monthString = toISOMonthString(month);
  const totals = await sumActivity([category.id], {
    from: category.accumulating ? undefined : monthString,
    to: monthString,
  });

  return (
    (await getTotalBudgetedAmount({ month: monthString, category })) +
    (totals.get(category.id) ?? 0)
  );
}

export async function calculateCategoryStartingBalance({
  month,
  category,
}: {
  month: Date;
  category: Pick<Category, "id" | "accumulating">;
}): Promise<number> {
  const totalBudgetedAmount = await getTotalBudgetedAmount({
    month: toISOMonthString(month),
    category,
  });

  if (!category.accumulating) {
    return totalBudgetedAmount;
  }

  // Only include activity before the start of this budget
  const totals = await sumActivity([category.id], {
    to: toISOMonthString(subMonths(month, 1)),
  });

  return totalBudgetedAmount + (totals.get(category.id) ?? 0);
}
