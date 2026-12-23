import { getTopCategories } from "~/functions/getTopCategories";
import { useServerFnData } from "~/hooks/useServerFnData";

interface Category {
  id: string;
  name: string;
  balance: number;
}

export function useSortedCategories(categories: Category[]) {
  const topCategoryIds = useServerFnData(getTopCategories) ?? [];
  const getRank = (category: Category) => {
    const topIndex = topCategoryIds.indexOf(category.id);
    return topIndex === -1 ? Infinity : topIndex;
  };
  return categories.toSorted((category1, category2) => {
    const rank1 = getRank(category1);
    const rank2 = getRank(category2);
    // Subtracting two Infinity ranks gives NaN, so compare instead.
    return rank1 === rank2 ? 0 : rank1 < rank2 ? -1 : 1;
  });
}
