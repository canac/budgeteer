import { createBudget, createBudgetCategory, createCategory } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getOverview } from "./getOverview.ts";
import { transferLeftovers } from "./transferLeftovers.ts";

describe("getOverview", () => {
  it("keeps the leftover pool the same after leftovers move between past months", async () => {
    const [budget, source, destination] = await Promise.all([
      createBudget({ month: "2025-03" }),
      createCategory({ accumulating: false, createdMonth: "2025-03" }),
      createCategory({ accumulating: false, createdMonth: "2025-03" }),
    ]);
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 1000,
        category: { connect: { id: source.id } },
        budget: { connect: { id: budget.id } },
      }),
      createBudgetCategory({
        budgetedAmount: 0,
        category: { connect: { id: destination.id } },
        budget: { connect: { id: budget.id } },
      }),
    ]);
    const before = await getOverview();

    await transferLeftovers({ data: { month: "2025-03", destinationCategoryId: destination.id } });

    expect(before.leftoverBalance).toBe(1000);
    expect((await getOverview()).leftoverBalance).toBe(1000);
  });

  it("empties the leftover pool after leftovers move into a fund", async () => {
    const [budget, source, fund] = await Promise.all([
      createBudget({ month: "2025-03" }),
      createCategory({ accumulating: false, createdMonth: "2025-03" }),
      createCategory({ accumulating: true, createdMonth: "2025-03" }),
    ]);
    await Promise.all([
      createBudgetCategory({
        budgetedAmount: 1000,
        category: { connect: { id: source.id } },
        budget: { connect: { id: budget.id } },
      }),
      createBudgetCategory({
        budgetedAmount: 0,
        category: { connect: { id: fund.id } },
        budget: { connect: { id: budget.id } },
      }),
    ]);

    await transferLeftovers({ data: { month: "2025-03", destinationCategoryId: fund.id } });

    expect((await getOverview()).leftoverBalance).toBe(0);
  });
});
