import { subMonths } from "date-fns";
import {
  connect,
  createBudget,
  createBudgetCategory,
  createCategory,
  createTransaction,
} from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { toISODateString, toISOMonthString } from "~/lib/iso.ts";
import { getOverview } from "./getOverview.ts";

describe("getOverview", () => {
  const today = new Date();
  const month = toISOMonthString(today);
  const previousMonth = toISOMonthString(subMonths(today, 1));

  const createSpending = async (accumulating: boolean) => {
    const [previousBudget, budget, category] = await Promise.all([
      createBudget({ month: previousMonth }),
      createBudget({ month }),
      createCategory({ accumulating, flexible: true, createdMonth: previousMonth }),
    ]);
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 50000,
        category: connect(category.id),
        budget: connect(previousBudget.id),
      }),
      createBudgetCategory({
        budgetedAmount: 5000,
        category: connect(category.id),
        budget: connect(budget.id),
      }),
      createTransaction({
        date: toISODateString(today),
        transactionCategories: (split) => split.create({ amount: -20000, categoryId: category.id }),
      }),
    ]);
  };

  it("counts a fund's carried balance as available", async () => {
    await createSpending(true);

    expect(await getOverview()).toMatchObject({
      flexibleSpent: 20000,
      flexibleAvailable: 55000,
      categories: [{ spent: 20000, available: 55000, balance: 35000 }],
    });
  });

  it("only counts this month's budget as available for a regular category", async () => {
    await createSpending(false);

    expect(await getOverview()).toMatchObject({
      flexibleSpent: 20000,
      flexibleAvailable: 5000,
      categories: [{ spent: 20000, available: 5000, balance: -15000 }],
    });
  });
});
