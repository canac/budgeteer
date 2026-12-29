import { connect, createBudget, createBudgetCategory, createCategory } from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import type { Budget, Category } from "~/lib/models.ts";
import { find, pluck } from "~/lib/collections.ts";
import { getPrisma } from "../../test/helpers.ts";
import { createTransfer } from "./createTransfer.ts";
import { getBudgetByMonth } from "./getBudgetByMonth.ts";
import { settleMonth } from "./settleMonth.ts";

describe("getBudgetByMonth", () => {
  const month = "2025-03";
  let sourceId: string;
  let fundId: string;
  let regularId: string;
  let march: Budget;
  let april: Budget;
  beforeEach(async () => {
    const [source, fund, regular, ...budgets] = await Promise.all([
      createCategory({ accumulating: false, createdMonth: month }),
      createCategory({ accumulating: true, createdMonth: month }),
      createCategory({ accumulating: false, createdMonth: month }),
      createBudget({ month }),
      createBudget({ month: "2025-04" }),
    ]);
    [march, april] = budgets;
    sourceId = source.id;
    fundId = fund.id;
    regularId = regular.id;
    await Promise.all(
      [march, april].flatMap((budget) =>
        [source, fund, regular].map((category) =>
          createBudgetCategory({
            budgetedAmount: category.id === sourceId && budget.id === march.id ? 1000 : 0,
            category: connect(category.id),
            budget: connect(budget.id),
          }),
        ),
      ),
    );
  });

  const getMonths = () =>
    Promise.all([
      getBudgetByMonth({ data: { month } }),
      getBudgetByMonth({ data: { month: "2025-04" } }),
    ]);

  const fundBalance = ({ leftoversDestinations }: Awaited<ReturnType<typeof getBudgetByMonth>>) =>
    find(leftoversDestinations, "id", fundId)?.balance;

  it("empties the month's leftovers into a fund", async () => {
    await settleMonth({ data: { month, destinationCategoryId: fundId } });

    const months = await getMonths();
    expect(months).toMatchObject([
      { totalLeftovers: 0, leftoversDestinationIds: [fundId] },
      { totalLeftovers: 0, leftoversDestinationIds: [] },
    ]);
    expect(months.map((budget) => fundBalance(budget))).toEqual([1000, 1000]);
  });

  it("carries leftovers into next month", async () => {
    await settleMonth({ data: { month, destinationCategoryId: regularId } });

    expect(await getMonths()).toMatchObject([
      { totalLeftovers: 0, leftoversDestinationIds: [regularId] },
      { totalLeftovers: 1000, leftoversDestinationIds: [] },
    ]);
  });

  it("omits a settled destination that can no longer receive leftovers", async () => {
    await settleMonth({ data: { month, destinationCategoryId: regularId } });
    await getPrisma()
      .orm.public.Category.where({ id: regularId })
      .updateFirst({ deletedMonth: "2025-04" });

    const budget = await getBudgetByMonth({ data: { month } });
    expect(budget.leftoversDestinationIds).toEqual([]);
  });

  it("does not treat a transfer as moved leftovers", async () => {
    await createTransfer({
      data: { amount: 400, month, sourceCategoryId: sourceId, destinationCategoryId: fundId },
    });

    const budget = await getBudgetByMonth({ data: { month } });
    expect(budget).toMatchObject({ totalLeftovers: 600, leftoversDestinationIds: [] });
    expect(fundBalance(budget)).toBe(400);
  });

  it("offers funds in this month's budget and regular categories in next month's", async () => {
    const createIn = async (budget: Budget, fields: Partial<Category>) => {
      const category = await createCategory({ createdMonth: budget.month, ...fields });
      await createBudgetCategory({
        category: connect(category.id),
        budget: connect(budget.id),
      });
      return category;
    };
    const [endingFund, marchOnlyRegular, newFund, newRegular] = await Promise.all([
      createIn(march, { accumulating: true, deletedMonth: april.month }),
      createIn(march, { accumulating: false }),
      createIn(april, { accumulating: true }),
      createIn(april, { accumulating: false }),
    ]);

    const { leftoversDestinations } = await getBudgetByMonth({ data: { month } });

    const ids = pluck(leftoversDestinations, "id");
    expect(ids).toEqual(expect.arrayContaining([fundId, regularId, endingFund.id, newRegular.id]));
    expect(ids).not.toContain(marchOnlyRegular.id);
    expect(ids).not.toContain(newFund.id);
    expect(find(leftoversDestinations, "id", newRegular.id)?.balance).toBeNull();
  });

  it("copies the previous budget into a new month", async () => {
    const budget = await getBudgetByMonth({ data: { month: "2025-05" } });

    expect(budget).toMatchObject({ month: "2025-05" });
    expect(pluck(budget.budgetCategories, "categoryId").toSorted()).toEqual(
      [sourceId, fundId, regularId].toSorted(),
    );
  });

  it("copies a previous budget without categories", async () => {
    await createBudget({ month: "2025-06" });

    const budget = await getBudgetByMonth({ data: { month: "2025-07" } });

    expect(budget).toMatchObject({ month: "2025-07", budgetCategories: [] });
  });
});
