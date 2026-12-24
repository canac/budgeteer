import { parseISO } from "date-fns";
import {
  connect,
  createBudget,
  createBudgetCategory,
  createCategory,
  createTransaction,
} from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import type { Budget, Category } from "~/lib/models.ts";
import { calculateCategoryBalance } from "~/lib/calculateBalance.ts";
import { find, pluck } from "~/lib/collections.ts";
import { orThrow } from "~/lib/orThrow.ts";
import { getPrisma } from "../../test/helpers.ts";
import { transferLeftovers } from "./transferLeftovers.ts";

describe("transferLeftovers", () => {
  const prisma = getPrisma();
  const month = "2025-03";

  let budget: Budget;
  let fund: Category;
  beforeEach(async () => {
    [budget, fund] = await Promise.all([
      createBudget({ month }),
      createCategory({ accumulating: true, createdMonth: month }),
    ]);
    await addToBudget(fund);
  });

  const addToBudget = (category: Category, budgetedAmount = 0, { id } = budget) =>
    createBudgetCategory({
      budgetedAmount,
      category: connect(category.id),
      budget: connect(id),
    });
  const createFund = async () => {
    const category = await createCategory({ accumulating: true, createdMonth: month });
    await addToBudget(category);
    return category;
  };
  const spend = (category: Category, amount: number) =>
    createTransaction({
      date: "2025-03-20",
      transactionCategories: (split) => split.create({ amount: -amount, categoryId: category.id }),
    });
  const setAccumulating = ({ id }: Category, accumulating: boolean) =>
    orThrow(prisma.orm.public.Category.where({ id }).updateFirst({ accumulating }));

  const createLeftover = async (budgetedAmount: number, spent: number) => {
    const category = await createCategory({ accumulating: false, createdMonth: month });
    await Promise.all([
      addToBudget(category, budgetedAmount),
      createTransaction({
        date: "2025-03-10",
        transactionCategories: (split) => split.create({ amount: -spent, categoryId: category.id }),
      }),
    ]);
    return category;
  };

  const nextMonth = "2025-04";
  const balance = (category: Category, balanceMonth = month) =>
    calculateCategoryBalance({ month: parseISO(balanceMonth), category });
  const getMove = (id: string) =>
    prisma.orm.public.Move.where({ id }).include("lines").firstOrThrow();
  const sourceIds = (lines: Array<{ categoryId: string; destination: boolean }>) =>
    pluck(
      lines.filter((line) => !line.destination),
      "categoryId",
    ).toSorted();

  it("moves a positive total from leftovers into the destination", async () => {
    const [under, over] = await Promise.all([
      createLeftover(5000, 2000),
      createLeftover(3000, 4000),
    ]);

    const { id } = await transferLeftovers({
      data: { month, destinationCategoryId: fund.id },
    });

    expect(await balance(under)).toBe(0);
    expect(await balance(over)).toBe(0);
    expect(await balance(fund)).toBe(2000);
    const move = await getMove(id);
    expect(move).toMatchObject({ leftoversMonth: month });
    expect(sourceIds(move.lines)).toEqual([under.id, over.id].toSorted());
    expect(find(move.lines, "destination", true)).toMatchObject({
      categoryId: fund.id,
      month,
      amount: 2000,
    });
  });

  it("updates the existing transfer into the same destination", async () => {
    const [first, second] = await Promise.all([
      createLeftover(5000, 1000),
      createLeftover(2000, 2000),
    ]);
    const { id } = await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });
    expect(sourceIds((await getMove(id)).lines)).toEqual([first.id]);
    await Promise.all([
      createTransaction({
        date: "2025-03-20",
        transactionCategories: (split) => split.create({ amount: -1500, categoryId: first.id }),
      }),
      createTransaction({
        date: "2025-03-20",
        transactionCategories: (split) => split.create({ amount: -500, categoryId: second.id }),
      }),
    ]);

    const updated = await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });

    expect(updated.id).toBe(id);
    expect(await prisma.orm.public.Move.all()).toHaveLength(1);
    expect(await balance(first)).toBe(0);
    expect(await balance(second)).toBe(0);
    expect(await balance(fund)).toBe(2000);
    const { lines } = await getMove(id);
    expect(sourceIds(lines)).toEqual([first.id, second.id].toSorted());
    expect(find(lines, "destination", true)).toMatchObject({ categoryId: fund.id, amount: 2000 });
  });
  it("replaces the month's transfer into a different destination", async () => {
    const [leftover, otherFund] = await Promise.all([createLeftover(5000, 1000), createFund()]);
    const { id } = await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });
    await createTransaction({
      date: "2025-03-20",
      transactionCategories: (split) => split.create({ amount: -1500, categoryId: leftover.id }),
    });

    const created = await transferLeftovers({
      data: { month, destinationCategoryId: otherFund.id },
    });

    expect(created.id).not.toBe(id);
    expect(await prisma.orm.public.Move.all()).toHaveLength(1);
    expect(await balance(leftover)).toBe(0);
    expect(await balance(fund)).toBe(0);
    expect(await balance(otherFund)).toBe(2500);
  });

  it("keeps one move when two requests race", async () => {
    const [leftover, otherFund] = await Promise.all([createLeftover(5000, 1000), createFund()]);

    await Promise.allSettled(
      [fund, otherFund].map(({ id }) =>
        transferLeftovers({ data: { month, destinationCategoryId: id } }),
      ),
    );

    expect(await prisma.orm.public.Move.all()).toHaveLength(1);
    expect(await balance(leftover)).toBe(0);
  });

  it("rejects a regular destination that is inactive next month", async () => {
    const [, destination] = await Promise.all([
      createLeftover(5000, 1000),
      createCategory({ accumulating: false, createdMonth: month, deletedMonth: "2025-04" }),
    ]);

    await expect(() =>
      transferLeftovers({ data: { month, destinationCategoryId: destination.id } }),
    ).rejects.toThrow("Destination must exist next month");
  });

  describe("into a regular category", () => {
    let destination: Category;
    beforeEach(async () => {
      const [category, nextBudget] = await Promise.all([
        createCategory({ accumulating: false, createdMonth: month }),
        createBudget({ month: nextMonth }),
      ]);
      destination = category;
      await addToBudget(destination, 0, nextBudget);
    });

    it("rejects a destination that is missing from next month's budget", async () => {
      const leftover = await createLeftover(5000, 1000);

      await expect(() =>
        transferLeftovers({ data: { month, destinationCategoryId: leftover.id } }),
      ).rejects.toThrow("Destination must exist next month");
    });

    it("accepts this month's categories when next month has no budget yet", async () => {
      await prisma.orm.public.Budget.where({ month: nextMonth }).deleteFirst();
      const leftover = await createLeftover(5000, 1000);

      await transferLeftovers({ data: { month, destinationCategoryId: leftover.id } });

      expect(await balance(leftover, nextMonth)).toBe(4000);
    });

    it("moves leftovers into the destination next month", async () => {
      const [under, over] = await Promise.all([
        createLeftover(5000, 2000),
        createLeftover(3000, 4000),
      ]);

      const { id } = await transferLeftovers({
        data: { month, destinationCategoryId: destination.id },
      });

      expect(await balance(under)).toBe(0);
      expect(await balance(over)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(2000);
      const move = await getMove(id);
      expect(move).toMatchObject({ leftoversMonth: month });
      expect(sourceIds(move.lines)).toEqual([under.id, over.id].toSorted());
      expect(find(move.lines, "destination", true)).toMatchObject({
        categoryId: destination.id,
        month: nextMonth,
        amount: 2000,
      });
    });

    it("updates both halves when run again", async () => {
      const leftover = await createLeftover(5000, 1000);
      const { id } = await transferLeftovers({
        data: { month, destinationCategoryId: destination.id },
      });
      await createTransaction({
        date: "2025-03-20",
        transactionCategories: (split) => split.create({ amount: -1500, categoryId: leftover.id }),
      });

      const updated = await transferLeftovers({
        data: { month, destinationCategoryId: destination.id },
      });

      expect(updated.id).toBe(id);
      expect(await prisma.orm.public.Move.all()).toHaveLength(1);
      expect(await balance(leftover)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(2500);
    });

    it("moves leftovers into a destination that is also a source", async () => {
      const [leftover] = await Promise.all([
        createLeftover(5000, 1000),
        addToBudget(destination, 2000),
      ]);

      await transferLeftovers({ data: { month, destinationCategoryId: destination.id } });

      expect(await balance(leftover)).toBe(0);
      expect(await balance(destination)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(6000);
    });

    it("updates a destination that is also a source", async () => {
      const [, leftover] = await Promise.all([
        addToBudget(destination, 2000),
        createLeftover(5000, 1000),
      ]);
      await transferLeftovers({ data: { month, destinationCategoryId: destination.id } });
      await createTransaction({
        date: "2025-03-20",
        transactionCategories: (split) =>
          split.create({ amount: -500, categoryId: destination.id }),
      });

      await transferLeftovers({ data: { month, destinationCategoryId: destination.id } });

      expect(await balance(leftover)).toBe(0);
      expect(await balance(destination)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(5500);
    });

    it("swaps between a fund and a regular category", async () => {
      const leftover = await createLeftover(5000, 1000);

      await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });
      await transferLeftovers({ data: { month, destinationCategoryId: destination.id } });

      expect(await prisma.orm.public.Move.all()).toHaveLength(1);
      expect(await balance(fund)).toBe(0);
      expect(await balance(leftover)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(4000);

      await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });

      expect(await prisma.orm.public.Move.all()).toHaveLength(1);
      expect(await balance(fund)).toBe(4000);
      expect(await balance(leftover)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(0);
    });

    it("keeps last month's leftovers when moving leftovers again", async () => {
      const leftover = await createLeftover(5000, 1000);
      const { id } = await transferLeftovers({
        data: { month, destinationCategoryId: destination.id },
      });

      await transferLeftovers({
        data: { month: nextMonth, destinationCategoryId: destination.id },
      });

      expect(await prisma.orm.public.Move.where({ id }).all()).toHaveLength(1);
      expect(await balance(leftover)).toBe(0);
      expect(await balance(destination, nextMonth)).toBe(0);
      expect(await balance(destination, "2025-05")).toBe(4000);
    });

    it("sends nothing next month when leftovers cancel out", async () => {
      await Promise.all([createLeftover(3000, 2000), createLeftover(1000, 2000)]);

      const { id } = await transferLeftovers({
        data: { month, destinationCategoryId: destination.id },
      });

      const { lines } = await getMove(id);
      expect(find(lines, "destination", true)).toMatchObject({ month: nextMonth, amount: 0 });
    });
  });

  it("sends nothing to the fund when leftovers cancel out", async () => {
    const [under, over] = await Promise.all([
      createLeftover(3000, 2000),
      createLeftover(1000, 2000),
    ]);

    const { id } = await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });

    expect(await balance(under)).toBe(0);
    expect(await balance(over)).toBe(0);
    const { lines } = await getMove(id);
    expect(sourceIds(lines)).toEqual([under.id, over.id].toSorted());
    expect(find(lines, "destination", true)).toMatchObject({ categoryId: fund.id, amount: 0 });
  });

  it.each([
    { createdMonth: "2025-04", deletedMonth: null },
    { createdMonth: month, deletedMonth: month },
  ])("rejects a destination that is inactive during the month", async (months) => {
    const [, destination] = await Promise.all([
      createLeftover(5000, 1000),
      createCategory({ accumulating: true, ...months }),
    ]);

    await expect(() =>
      transferLeftovers({ data: { month, destinationCategoryId: destination.id } }),
    ).rejects.toThrow("Destination must exist during the month");
  });

  it("deletes the existing transfer when later spending uses up the leftovers", async () => {
    const leftover = await createLeftover(5000, 1000);
    await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });
    await spend(leftover, 4000);

    await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });

    expect(await prisma.orm.public.Move.all()).toHaveLength(0);
    expect(await balance(leftover)).toBe(0);
    expect(await balance(fund)).toBe(0);
  });

  it("updates a transfer into a source that became a fund", async () => {
    const [source, other] = await Promise.all([
      createLeftover(5000, 1000),
      createLeftover(3000, 1000),
    ]);
    await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });
    const newFund = await setAccumulating(source, true);

    await transferLeftovers({ data: { month, destinationCategoryId: source.id } });

    expect(await balance(newFund)).toBe(6000);
    expect(await balance(other)).toBe(0);
    expect(await balance(fund)).toBe(0);
  });

  it("empties a destination that became a regular category", async () => {
    const [leftover, otherFund] = await Promise.all([createLeftover(5000, 1000), createFund()]);
    await prisma.orm.public.BudgetCategory.where({ categoryId: fund.id }).updateAll({
      budgetedAmount: 500,
    });
    await transferLeftovers({ data: { month, destinationCategoryId: fund.id } });
    const regular = await setAccumulating(fund, false);

    await transferLeftovers({ data: { month, destinationCategoryId: otherFund.id } });

    expect(await balance(leftover)).toBe(0);
    expect(await balance(regular)).toBe(0);
    expect(await balance(otherFund)).toBe(4500);
  });

  it("rejects when there is nothing to transfer", async () => {
    await createLeftover(2000, 2000);

    await expect(() =>
      transferLeftovers({ data: { month, destinationCategoryId: fund.id } }),
    ).rejects.toThrow("Nothing to transfer");
  });
});
