import { startOfMonth } from "date-fns";
import {
  connect,
  createBudget,
  createBudgetCategory,
  createCategory,
  createMove,
  createTransaction,
  createVendorRule,
} from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import { toISODateString, toISOMonthString } from "~/lib/iso.ts";
import { getPrisma } from "../../test/helpers.ts";
import { getCategoryHistory } from "./getCategoryHistory.ts";

describe("getCategoryHistory", () => {
  const prisma = getPrisma();

  let categoryId: string;
  beforeEach(async () => {
    const [budget, category] = await Promise.all([
      createBudget({ month: "2025-01" }),
      createCategory({ createdMonth: "2025-01" }),
    ]);
    categoryId = category.id;
    await prisma.orm.public.BudgetCategory.create({
      budgetedAmount: 5000,
      categoryId,
      budgetId: budget.id,
    });
  });

  it("returns the history for a single-month range", async () => {
    const now = new Date();
    const budget = await createBudget({ month: toISOMonthString(now) });
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 3000,
        category: connect(categoryId),
        budget: connect(budget.id),
      }),
      createTransaction({
        date: toISODateString(startOfMonth(now)),
        transactionCategories: (split) => split.create({ amount: -1000, categoryId }),
      }),
    ]);

    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.category.id).toBe(categoryId);
    expect(result.startMonth).toBe("2025-01");
    expect(result.totalBudgeted).toBe(5000);
    expect(result.monthlyBreakdown).toHaveLength(1);
    expect(result.currentBalance).toBe(2000);
  });

  it.each([
    { includeTransfers: false, spent: 1000 },
    { includeTransfers: true, spent: 500 },
  ])("counts leftovers when includeTransfers is $includeTransfers", async (options) => {
    await Promise.all([
      createTransaction({
        date: "2025-01-10",
        transactionCategories: (split) => split.create({ amount: -1000, categoryId }),
      }),
      createCategory().then((source) =>
        createMove({
          leftoversMonth: "2024-12",
          lines: (line) =>
            line.create([
              { categoryId: source.id, month: "2024-12", amount: -500 },
              { categoryId, month: "2025-01", amount: 500, destination: true },
            ]),
        }),
      ),
    ]);

    const result = await getCategoryHistory({
      data: {
        categoryId,
        startMonth: "2025-01",
        endMonth: "2025-01",
        includeTransfers: options.includeTransfers,
      },
    });

    expect(result.totalSpent).toBe(options.spent);
  });

  it("lists leftovers once when they leave and re-enter the category", async () => {
    const [budget, other] = await Promise.all([
      createBudget({ month: "2025-02" }),
      createCategory(),
    ]);
    await prisma.orm.public.BudgetCategory.create({
      budgetedAmount: 0,
      categoryId,
      budgetId: budget.id,
    });
    const { id } = await createMove({
      leftoversMonth: "2025-01",
      lines: (line) =>
        line.create([
          { categoryId, month: "2025-01", amount: -300 },
          { categoryId: other.id, month: "2025-01", amount: -200 },
          { categoryId, month: "2025-02", amount: 500, destination: true },
        ]),
    });

    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-02", includeTransfers: true },
    });

    expect(result.transactions).toMatchObject([
      { kind: "move", id, date: "2025-01-31", amount: 200 },
    ]);
    expect(result.monthlyBreakdown).toMatchObject([
      { month: "2025-01", spent: 300 },
      { month: "2025-02", spent: -500 },
    ]);
  });

  it("reports the category as deletable when nothing blocks deletion", async () => {
    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.deletable).toEqual({ valid: true });
  });

  it("returns every month the category has a budget, even outside the range", async () => {
    const budget = await createBudget({ month: "2025-03" });
    await prisma.orm.public.BudgetCategory.create({
      budgetedAmount: 5000,
      categoryId,
      budgetId: budget.id,
    });
    await createBudget({ month: "2025-02" });

    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.budgetMonths.toSorted()).toEqual(["2025-01", "2025-03"]);
  });

  it("reports the category as not deletable when a vendor rule references it", async () => {
    await createVendorRule({ category: connect(categoryId) });

    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.deletable.valid).toBe(false);
  });
});
