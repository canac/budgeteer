import { createServerFn } from "@tanstack/react-start";
import { subMonths } from "date-fns";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

export const getTopCategories = createServerFn().handler(async () => {
  const prisma = getPrisma();
  const since = subMonths(new Date(), 3);
  const [splitCounts, lineCounts] = await Promise.all([
    prisma.orm.public.TransactionCategory.where((split) =>
      split.transaction.some((transaction) => transaction.date.gte(toISODateString(since))),
    )
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ count: aggregate.count() })),
    prisma.orm.public.MoveLine.where((line) => line.month.gte(toISOMonthString(since)))
      .where((line) => line.move.some({ leftoversMonth: null }))
      .groupBy("categoryId")
      .aggregate((aggregate) => ({ count: aggregate.count() })),
  ]);

  const counts = new Map<string, number>();
  for (const { categoryId, count } of [...splitCounts, ...lineCounts]) {
    counts.set(categoryId, (counts.get(categoryId) ?? 0) + count);
  }
  return [...counts]
    .toSorted(([, first], [, second]) => second - first)
    .slice(0, 3)
    .map(([categoryId]) => categoryId);
});
