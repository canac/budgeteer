import { createServerFn } from "@tanstack/react-start";
import { subMonths } from "date-fns";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

export const getTopCategories = createServerFn().handler(async () => {
  const prisma = getPrisma();
  const since = subMonths(new Date(), 3);
  const [splitCounts, lineCounts] = await Promise.all([
    prisma.transactionCategory.groupBy({
      by: ["categoryId"],
      where: { transaction: { date: { gte: toISODateString(since) } } },
      _count: { categoryId: true },
    }),
    prisma.moveLine.groupBy({
      by: ["categoryId"],
      where: {
        month: { gte: toISOMonthString(since) },
        move: { leftoversMonth: null },
      },
      _count: { categoryId: true },
    }),
  ]);

  const counts = new Map<string, number>();
  for (const { categoryId, _count } of [...splitCounts, ...lineCounts]) {
    counts.set(categoryId, (counts.get(categoryId) ?? 0) + _count.categoryId);
  }
  return [...counts]
    .toSorted(([, first], [, second]) => second - first)
    .slice(0, 3)
    .map(([categoryId]) => categoryId);
});
