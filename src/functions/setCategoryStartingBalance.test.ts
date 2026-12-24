import {
  connect,
  createBalanceAdjustment,
  createBudget,
  createCategory,
  createTransaction,
} from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import type { Budget, Category } from "~/lib/models.ts";
import { getPrisma } from "../../test/helpers.ts";
import { setCategoryStartingBalance } from "./setCategoryStartingBalance.ts";

describe("setCategoryStartingBalance", () => {
  const prisma = getPrisma();

  const month = "2025-02";
  const prevMonth = "2025-01";
  let categoryId: string;
  beforeEach(async () => {
    const [prevBudget, budget, category]: [Budget, Budget, Category] = await Promise.all([
      createBudget({ month: prevMonth }),
      createBudget({ month }),
      createCategory({ createdMonth: prevMonth, accumulating: true }),
    ]);
    categoryId = category.id;
    await Promise.all([
      prisma.orm.public.BudgetCategory.createAll([
        { budgetedAmount: 400, categoryId, budgetId: prevBudget.id },
        { budgetedAmount: 500, categoryId, budgetId: budget.id },
      ]),
      createTransaction({
        amount: -100,
        date: "2025-01-10",
        transactionCategories: (split) => split.create({ amount: -100, categoryId }),
      }),
      createTransaction({
        amount: -200,
        date: "2025-01-20",
        transactionCategories: (split) => split.create({ amount: -200, categoryId }),
      }),
    ]);
  });

  it("creates a new balance adjustment when none exists", async () => {
    await setCategoryStartingBalance({ data: { categoryId, month, targetBalance: 400 } });

    const adjustments = await prisma.orm.public.BalanceAdjustment.all();
    expect(adjustments).toMatchObject([{ categoryId, month: "2025-02", amount: 300 }]);
  });

  it("updates existing balance adjustment", async () => {
    const existing = await createBalanceAdjustment({
      category: connect(categoryId),
      month: "2025-02",
      amount: 300,
    });

    await setCategoryStartingBalance({ data: { categoryId, month, targetBalance: 400 } });

    const adjustments = await prisma.orm.public.BalanceAdjustment.all();
    expect(adjustments).toMatchObject([{ id: existing.id, amount: 600 }]);
  });

  it("deletes existing adjustment when new total is zero", async () => {
    const existing = await createBalanceAdjustment({
      category: connect(categoryId),
      month: "2025-02",
      amount: 300,
    });

    await setCategoryStartingBalance({ data: { categoryId, month, targetBalance: -200 } });

    const deleted = await prisma.orm.public.BalanceAdjustment.where({ id: existing.id }).first();
    expect(deleted).toBeNull();
  });

  it("does nothing when target already matches current balance", async () => {
    await setCategoryStartingBalance({ data: { categoryId, month, targetBalance: 100 } });

    expect(await prisma.orm.public.BalanceAdjustment.all()).toHaveLength(0);
  });

  it("throws when category is non-accumulating", async () => {
    const nonAccumulating = await createCategory({
      createdMonth: prevMonth,
      accumulating: false,
    });

    await expect(
      setCategoryStartingBalance({
        data: { categoryId: nonAccumulating.id, month, targetBalance: 500 },
      }),
    ).rejects.toThrow("Expected at least one row");
  });
});
