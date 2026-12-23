import {
  createAmountRule,
  createBalanceAdjustment,
  createBudget,
  createVendorRule,
  createCategory,
  createMove,
  createTransaction,
} from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { deleteCategory } from "./deleteCategory.ts";

describe("deleteCategory", () => {
  const prisma = getPrisma();

  let categoryId: string;
  beforeEach(async () => {
    let jan, feb;
    [jan, feb, categoryId] = await Promise.all([
      createBudget({ month: "2025-01" }),
      createBudget({ month: "2025-02" }),
      createCategory({ createdMonth: "2025-01" }).then(({ id }) => id),
    ]);
    await prisma.budgetCategory.createMany({
      data: [
        { budgetedAmount: 100, categoryId, budgetId: jan.id },
        { budgetedAmount: 100, categoryId, budgetId: feb.id },
      ],
    });
  });

  it("sets deletedMonth and removes future budgetCategories", async () => {
    await deleteCategory({ data: { categoryId, month: "2025-02" } });

    const updated = await prisma.category.findUniqueOrThrow({ where: { id: categoryId } });
    expect(updated.deletedMonth).toBe("2025-02");

    const remaining = await prisma.budgetCategory.findMany({
      where: { categoryId },
      include: { budget: true },
    });
    expect(remaining.map((bc) => bc.budget.month)).toEqual(["2025-01"]);
  });

  it("rejects deletion when transactions exist in the current or future months", async () => {
    await createTransaction({
      amount: -100,
      date: "2025-02-15",
      transactionCategories: { create: { amount: -100, categoryId } },
    });

    await expect(() => deleteCategory({ data: { categoryId, month: "2025-02" } })).rejects.toThrow(
      /transactions in the current or future months/,
    );
  });

  it("rejects deletion when transfers exist in the current or future months", async () => {
    const source = await createCategory();
    await createMove({
      leftoversMonth: "2025-01",
      lines: {
        create: [
          { categoryId: source.id, month: "2025-01", amount: -100 },
          { categoryId, month: "2025-02", amount: 100, destination: true },
        ],
      },
    });

    await expect(() => deleteCategory({ data: { categoryId, month: "2025-02" } })).rejects.toThrow(
      /transfers in the current or future months/,
    );
  });

  it("rejects deletion when balance adjustments exist in the current or future months", async () => {
    await createBalanceAdjustment({
      category: { connect: { id: categoryId } },
      month: "2025-02",
    });

    await expect(() => deleteCategory({ data: { categoryId, month: "2025-02" } })).rejects.toThrow(
      /balance adjustments in the current or future months/,
    );
  });

  it("allows deletion when transfers and adjustments are only in earlier months", async () => {
    await Promise.all([
      createBalanceAdjustment({ category: { connect: { id: categoryId } }, month: "2025-01" }),
      createMove({
        lines: { create: { categoryId, month: "2025-01", amount: 100, destination: true } },
      }),
    ]);

    await expect(deleteCategory({ data: { categoryId, month: "2025-02" } })).resolves.not.toThrow();
  });

  it("rejects deletion when a vendor rule references the category", async () => {
    await createVendorRule({ category: { connect: { id: categoryId } } });

    await expect(() => deleteCategory({ data: { categoryId, month: "2025-02" } })).rejects.toThrow(
      /import rule/,
    );
  });

  it("rejects deletion when an amount rule's split references the category", async () => {
    await createAmountRule({
      amount: -1000,
      splits: { create: [{ categoryId, amount: -1000 }] },
    });

    await expect(() => deleteCategory({ data: { categoryId, month: "2025-02" } })).rejects.toThrow(
      /import rule/,
    );
  });
});
