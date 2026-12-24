import { memoize } from "@std/cache";
import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getFirstMonth = createServerFn().handler(
  memoize(async () => {
    const oldestBudget = await getPrisma()
      .orm.public.Budget.select("month")
      .orderBy((budget) => budget.month.asc())
      .first();
    return oldestBudget?.month ?? null;
  }),
);
