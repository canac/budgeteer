import { subMonths } from "date-fns";
import {
  connect,
  createBalanceAdjustment,
  createBudget,
  createBudgetCategory,
  createCategory,
  createMove,
  createTransaction,
} from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import type { Budget, Category } from "~/lib/models.ts";
import { pluck } from "~/lib/collections.ts";
import { toISOMonthString } from "~/lib/iso.ts";
import { getBudgetByMonth } from "./getBudgetByMonth.ts";
import { getPastMonths } from "./getPastMonths.ts";
import { settleMonth } from "./settleMonth.ts";

describe("getPastMonths", () => {
  const month = "2025-03";
  const nextMonth = "2025-04";

  const createRegular = () => createCategory({ accumulating: false, createdMonth: month });
  const createFund = () => createCategory({ accumulating: true, createdMonth: month });
  const addToBudget = (budget: Budget, category: Category, budgetedAmount: number) =>
    createBudgetCategory({
      budgetedAmount,
      category: connect(category.id),
      budget: connect(budget.id),
    });
  const spend = (category: Category, amount: number, date = "2025-03-20") =>
    createTransaction({
      date,
      transactionCategories: (split) => split.create({ amount: -amount, categoryId: category.id }),
    });

  it("returns nothing without any budgets", async () => {
    expect(await getPastMonths()).toEqual([]);
  });

  it("leaves out the current month", async () => {
    const now = new Date();
    const previousMonth = toISOMonthString(subMonths(now, 1));
    await Promise.all([
      createBudget({ month: previousMonth }),
      createBudget({ month: toISOMonthString(now) }),
    ]);

    expect(pluck(await getPastMonths(), "month")).toEqual([previousMonth]);
  });

  it("returns months oldest first", async () => {
    await Promise.all(["2025-03", "2025-05", "2024-12"].map((month) => createBudget({ month })));

    expect(pluck(await getPastMonths(), "month")).toEqual(["2024-12", "2025-03", "2025-05"]);
  });

  it("treats a month without regular categories as settled", async () => {
    await createBudget({ month });

    expect(await getPastMonths()).toEqual([{ month, leftovers: 0, settled: true }]);
  });

  it("reports positive and negative leftovers", async () => {
    const [budget, nextBudget, category] = await Promise.all([
      createBudget({ month }),
      createBudget({ month: nextMonth }),
      createRegular(),
    ]);
    await Promise.all([
      addToBudget(budget, category, 1000),
      addToBudget(nextBudget, category, 1000),
      spend(category, 400, "2025-03-31"),
      spend(category, 1500, "2025-04-01"),
    ]);

    expect(await getPastMonths()).toEqual([
      { month, leftovers: 600, settled: false },
      { month: nextMonth, leftovers: -500, settled: false },
    ]);
  });

  it("counts transactions, moves, and balance adjustments", async () => {
    const [budget, category, fund] = await Promise.all([
      createBudget({ month }),
      createRegular(),
      createFund(),
    ]);
    await Promise.all([
      addToBudget(budget, category, 1000),
      addToBudget(budget, fund, 0),
      spend(category, 100),
      spend(category, 200),
      createMove({
        lines: (line) =>
          line.create([
            { categoryId: category.id, month, amount: -30 },
            { categoryId: fund.id, month, amount: 30, destination: true },
          ]),
      }),
      createBalanceAdjustment({ category: connect(category.id), month, amount: 5 }),
    ]);

    expect(await getPastMonths()).toEqual([{ month, leftovers: 675, settled: false }]);
  });

  it("is not settled when balances cancel out to zero", async () => {
    const [budget, under, over] = await Promise.all([
      createBudget({ month }),
      createRegular(),
      createRegular(),
    ]);
    await Promise.all([
      addToBudget(budget, under, 2000),
      addToBudget(budget, over, 0),
      spend(over, 2000),
    ]);

    expect(await getPastMonths()).toEqual([{ month, leftovers: 0, settled: false }]);
  });

  it("ignores funds", async () => {
    const [budget, fund] = await Promise.all([createBudget({ month }), createFund()]);
    await Promise.all([addToBudget(budget, fund, 1000), spend(fund, 300)]);

    expect(await getPastMonths()).toEqual([{ month, leftovers: 0, settled: true }]);
  });

  it("ignores activity in categories missing from the month's budget", async () => {
    const [, category] = await Promise.all([createBudget({ month }), createRegular()]);
    await spend(category, 300);

    expect(await getPastMonths()).toEqual([{ month, leftovers: 0, settled: true }]);
  });

  it("is settled after leftovers go to a fund", async () => {
    const [budget, category, fund] = await Promise.all([
      createBudget({ month }),
      createRegular(),
      createFund(),
    ]);
    await Promise.all([addToBudget(budget, category, 1000), addToBudget(budget, fund, 0)]);

    await settleMonth({ data: { month, destinationCategoryId: fund.id } });

    expect(await getPastMonths()).toEqual([{ month, leftovers: 0, settled: true }]);
  });

  it("moves the amount to the next month when settling into a regular category", async () => {
    const [budget, nextBudget, source, destination] = await Promise.all([
      createBudget({ month }),
      createBudget({ month: nextMonth }),
      createRegular(),
      createRegular(),
    ]);
    await Promise.all([addToBudget(budget, source, 1000), addToBudget(nextBudget, destination, 0)]);

    await settleMonth({ data: { month, destinationCategoryId: destination.id } });

    expect(await getPastMonths()).toEqual([
      { month, leftovers: 0, settled: true },
      { month: nextMonth, leftovers: 1000, settled: false },
    ]);
  });

  it("becomes unsettled when a transaction is added later", async () => {
    const [budget, category, fund] = await Promise.all([
      createBudget({ month }),
      createRegular(),
      createFund(),
    ]);
    await Promise.all([addToBudget(budget, category, 1000), addToBudget(budget, fund, 0)]);
    await settleMonth({ data: { month, destinationCategoryId: fund.id } });

    await spend(category, 250);

    expect(await getPastMonths()).toEqual([{ month, leftovers: -250, settled: false }]);
  });

  it("matches the total leftovers on the month's budget", async () => {
    const [budget, first, second, fund] = await Promise.all([
      createBudget({ month }),
      createRegular(),
      createRegular(),
      createFund(),
    ]);
    await Promise.all([
      addToBudget(budget, first, 5000),
      addToBudget(budget, second, 3000),
      addToBudget(budget, fund, 700),
      spend(first, 1234),
      spend(second, 4321),
      spend(fund, 99),
    ]);

    const { totalLeftovers } = await getBudgetByMonth({ data: { month } });

    expect(totalLeftovers).toBe(2445);
    expect(await getPastMonths()).toMatchObject([{ month, leftovers: totalLeftovers }]);
  });
});
