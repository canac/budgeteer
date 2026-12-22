import { memoize } from "@std/cache";
import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getFirstMonth = createServerFn().handler(
  memoize(async () => {
    const oldestBudget = await getPrisma().budget.findFirst({
      select: {
        month: true,
      },
      orderBy: { month: "asc" },
    });
    return oldestBudget?.month ?? null;
  }),
);
