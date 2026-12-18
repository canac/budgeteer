import { startOfMonth } from "date-fns";
import {
  createBudget,
  createBudgetCategory,
  createCategory,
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
    await prisma.budgetCategory.create({
      data: { budgetedAmount: 5000, categoryId, budgetId: budget.id },
    });
  });

  it("returns the history for a single-month range", async () => {
    const now = new Date();
    const budget = await createBudget({ month: toISOMonthString(now) });
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 3000,
        category: { connect: { id: categoryId } },
        budget: { connect: { id: budget.id } },
      }),
      createTransaction({
        date: toISODateString(startOfMonth(now)),
        transactionCategories: { create: { amount: -1000, categoryId } },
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

  it("reports the category as deletable when nothing blocks deletion", async () => {
    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.deletable).toEqual({ valid: true });
  });

  it("returns every month the category has a budget, even outside the range", async () => {
    const budget = await createBudget({ month: "2025-03" });
    await prisma.budgetCategory.create({
      data: { budgetedAmount: 5000, categoryId, budgetId: budget.id },
    });
    await createBudget({ month: "2025-02" });

    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.budgetMonths.toSorted()).toEqual(["2025-01", "2025-03"]);
  });

  it("reports the category as not deletable when a vendor rule references it", async () => {
    await createVendorRule({ category: { connect: { id: categoryId } } });

    const result = await getCategoryHistory({
      data: { categoryId, startMonth: "2025-01", endMonth: "2025-01" },
    });

    expect(result.deletable.valid).toBe(false);
  });
});
