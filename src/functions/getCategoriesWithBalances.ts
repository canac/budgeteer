import { createServerFn } from "@tanstack/react-start";
import { calculateBalances } from "~/lib/calculateBalance";
import { find } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";

export const getCategoriesWithBalances = createServerFn().handler(async () => {
  const categories = await getPrisma().category.findMany({
    orderBy: { sortOrder: "asc" },
  });

  const balances = await calculateBalances(
    categories.map((category) => ({ categoryId: category.id, category })),
    new Date(),
  );

  return categories.map((category) => ({
    ...category,
    balance: find(balances, "categoryId", category.id)?.balance ?? 0,
  }));
});
