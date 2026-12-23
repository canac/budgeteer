import { parseISO } from "date-fns";
import {
  createBalanceAdjustment,
  createBudget,
  createBudgetCategory,
  createCategory,
  createMove,
  createTransaction,
} from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import {
  calculateBalances,
  calculateCategoryBalance,
  calculateCategoryStartingBalance,
} from "./calculateBalance.ts";

describe("calculateBalance", () => {
  const adjust = (categoryId: string, month: string, amount: number) =>
    createBalanceAdjustment({ category: { connect: { id: categoryId } }, month, amount });

  it("counts a fund's activity through the month", async () => {
    const [budget, fund] = await Promise.all([
      createBudget({ month: "2025-02" }),
      createCategory({ accumulating: true }),
    ]);
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 1000,
        category: { connect: { id: fund.id } },
        budget: { connect: { id: budget.id } },
      }),
      createTransaction({
        date: "2025-01-15",
        transactionCategories: { create: { amount: -100, categoryId: fund.id } },
      }),
      adjust(fund.id, "2025-01", 500),
      createCategory().then((source) =>
        createMove({
          lines: {
            create: [
              { categoryId: source.id, month: "2025-02", amount: -20 },
              { categoryId: fund.id, month: "2025-02", amount: 20, destination: true },
            ],
          },
        }),
      ),
      adjust(fund.id, "2025-03", 7000),
    ]);
    const category = { id: fund.id, accumulating: true };
    const month = parseISO("2025-02");

    const [[balances], balance, startingBalance] = await Promise.all([
      calculateBalances([{ categoryId: fund.id, category }], month),
      calculateCategoryBalance({ month, category }),
      calculateCategoryStartingBalance({ month, category }),
    ]);

    expect(balances).toMatchObject({ balance: 1420, spent: -20 });
    expect(balance).toBe(1420);
    expect(startingBalance).toBe(1400);
  });

  it("counts a regular category's activity in the month only", async () => {
    const [budget, regular] = await Promise.all([
      createBudget({ month: "2025-02" }),
      createCategory({ accumulating: false }),
    ]);
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 1000,
        category: { connect: { id: regular.id } },
        budget: { connect: { id: budget.id } },
      }),
      createCategory().then((other) =>
        createMove({
          lines: {
            create: [
              { categoryId: regular.id, month: "2025-02", amount: -300 },
              { categoryId: other.id, month: "2025-02", amount: 300, destination: true },
            ],
          },
        }),
      ),
      adjust(regular.id, "2025-01", 5000),
    ]);
    const category = { id: regular.id, accumulating: false };
    const month = parseISO("2025-02");

    const [[balances], balance] = await Promise.all([
      calculateBalances([{ categoryId: regular.id, category }], month),
      calculateCategoryBalance({ month, category }),
    ]);

    expect(balances).toMatchObject({ balance: 700, spent: 300 });
    expect(balance).toBe(700);
  });
});
