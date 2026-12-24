import { getRouteApi } from "@tanstack/react-router";
import type { Category } from "~/lib/models";
import { getCategoriesWithBalances } from "~/functions/getCategoriesWithBalances";
import { useServerFnData } from "~/hooks/useServerFnData";

const layoutRoute = getRouteApi("/_layout");

export interface CategoryWithBalance extends Category {
  /** undefined until the balances load */
  balance?: number;
}

/** Every category, including deleted ones. */
export function useCategoriesWithBalances(): CategoryWithBalance[] {
  const { categories } = layoutRoute.useLoaderData();
  return useServerFnData(getCategoriesWithBalances) ?? categories;
}
