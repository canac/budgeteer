import type { Collections } from "~/lib/createPrisma";
import type { Budget, BudgetCategory } from "~/lib/models";
import { getPrisma } from "~/lib/prisma";

/** Includes the budget's categories in display order */
export const withCategories = (budgets: Collections["Budget"]) =>
  budgets.include("budgetCategories", (budgetCategories) =>
    budgetCategories
      .orderBy((budgetCategory) => budgetCategory.category.sortOrder.asc())
      .include("category"),
  );

/** Creates the month's budget with the income and budgeted amounts of `source` */
export function copyBudget(
  source: Pick<Budget, "income"> & { budgetCategories: BudgetCategory[] },
  month: string,
) {
  const budgetCategories = source.budgetCategories.map(({ categoryId, budgetedAmount }) => ({
    categoryId,
    budgetedAmount,
  }));
  return getPrisma()
    .orm.public.Budget.with(withCategories)
    .create({
      month,
      income: source.income,
      // Creating an empty list of rows throws
      ...(budgetCategories.length > 0 && {
        budgetCategories: (budgetCategory) => budgetCategory.create(budgetCategories),
      }),
    });
}
