import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { calculateBalances } from "~/lib/calculateBalance";
import { find } from "~/lib/collections";
import { toISOMonthString } from "~/lib/iso";
import { getLeftoversDestinations, leftoversArrivalMonth } from "~/lib/leftoversDestination";
import { createMove, updateMove } from "~/lib/moves";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";

const inputSchema = object({
  month: monthDate(),
  destinationCategoryId: string(),
});

/**
 * Moves the month's regular category leftovers into a fund that month, or into a regular category
 * the next month. Replaces any other leftovers move that month, or deletes it if nothing is left to
 * move.
 */
export const transferLeftovers = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { month, destinationCategoryId } }) => {
    const prisma = getPrisma();
    const monthString = toISOMonthString(month);
    const [existing, budget, destination, destinations] = await Promise.all([
      prisma.orm.public.Move.where({ leftoversMonth: monthString })
        .include("lines", (lines) => lines.include("category"))
        .first(),
      prisma.orm.public.Budget.where({ month: monthString })
        .include("budgetCategories", (budgetCategories) =>
          budgetCategories
            .where(({ category }) => category.some({ accumulating: false }))
            .include("category"),
        )
        .firstOrThrow(),
      prisma.orm.public.Category.where({ id: destinationCategoryId }).firstOrThrow(),
      getLeftoversDestinations(month),
    ]);
    if (!find(destinations, "id", destinationCategoryId)) {
      throw new Error(
        destination.accumulating
          ? "Destination must exist during the month"
          : "Destination must exist next month",
      );
    }

    const leftovers = await calculateBalances(budget.budgetCategories, month);

    // Balances already include the existing move's lines this month, so build on top of them.
    // A category may have switched between regular and fund since then, so go by what it is now.
    const sourceAmounts = new Map<string, number>();
    const add = (categoryId: string, amount: number) =>
      sourceAmounts.set(categoryId, (sourceAmounts.get(categoryId) ?? 0) + amount);
    for (const { categoryId, amount, category, month } of existing?.lines ?? []) {
      if (month === monthString && !category.accumulating) {
        add(categoryId, amount);
      }
    }
    for (const { categoryId, balance } of leftovers) {
      add(categoryId, -balance);
    }
    const sources = [...sourceAmounts]
      .filter(([, amount]) => amount !== 0)
      .map(([categoryId, amount]) => ({ categoryId, month: monthString, amount }));
    if (sources.length === 0) {
      if (existing) {
        return orThrow(prisma.orm.public.Move.where({ id: existing.id }).deleteFirst());
      }
      throw new Error("Nothing to transfer");
    }
    const lines = [
      ...sources,
      {
        categoryId: destinationCategoryId,
        month: leftoversArrivalMonth(destination, month),
        amount: -sources.reduce((sum, { amount }) => sum + amount, 0),
        destination: true,
      },
    ];

    if (
      existing &&
      find(existing.lines, "destination", true)?.categoryId === destinationCategoryId
    ) {
      return updateMove(prisma, existing, { lines });
    }

    return prisma.transaction(async (tx) => {
      if (existing) {
        await orThrow(tx.orm.public.Move.where({ id: existing.id }).deleteFirst());
      }
      return createMove(tx, { leftoversMonth: monthString, lines });
    });
  });
