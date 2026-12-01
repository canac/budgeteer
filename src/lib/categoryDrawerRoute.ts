import { parseISO } from "date-fns";
import { getBudgetCategory } from "~/functions/getBudgetCategory";
import { monthFormatter } from "~/lib/formatters";

// Separate from `CategoryDrawer` so route configs don't pull the drawer into the main bundle

/** Loader for a route that renders `CategoryDrawer`. */
export async function loadCategoryDrawer({
  params: { month, category },
}: {
  params: { month: string; category: string };
}) {
  const budgetCategory = await getBudgetCategory({ data: { month, categoryId: category } });
  return { budgetCategory };
}

/** Head for a route that renders `CategoryDrawer`. */
export function categoryDrawerHead({
  loaderData,
  params,
}: {
  loaderData?: Awaited<ReturnType<typeof loadCategoryDrawer>>;
  params: { month: string };
}) {
  const category = loaderData?.budgetCategory.category.name;
  const month = monthFormatter.format(parseISO(params.month));
  return { meta: [{ title: `${category ?? "Category"} - ${month} | Budgeteer` }] };
}
