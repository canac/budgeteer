import type { UseFormReturnType } from "@mantine/form";
import type { ReactNode } from "react";
import type { CategorySplitFormValues } from "~/lib/categorySplit";
import { reconcileCategoryAmounts, remainingAmount } from "~/lib/categorySplit";
import { dollarsToPennies } from "~/lib/currencyConversion";
import { CategoryMultiSelect } from "~/shared/CategoryMultiSelect/CategoryMultiSelect";
import { CategorySplitFields } from "~/shared/CategorySplitFields/CategorySplitFields";

interface CategoryWithBalance {
  id: string;
  name: string;
  balance: number;
}

interface CategorySuggestion {
  categoryId: string;
  date: string;
}

export interface UseCategorySplitOptions {
  form: UseFormReturnType<CategorySplitFormValues>;
  categories: CategoryWithBalance[];
  total: number;
  suggestions?: CategorySuggestion[];
}

export interface UseCategorySplitResult {
  /** Unassigned pennies remaining */
  remainingAmount: number;

  /** The category select JSX node */
  categorySelect: ReactNode;

  /** The split fields JSX node */
  splitFields: ReactNode;
}

/**
 * Shared category-split behavior for transaction modals.
 */
export function useCategorySplit({
  form,
  categories,
  total,
  suggestions,
}: UseCategorySplitOptions): UseCategorySplitResult {
  const { categoryAmounts } = form.getValues();

  form.watch("selectedCategoryIds", ({ value, previousValue }) => {
    form.setFieldValue(
      "categoryAmounts",
      reconcileCategoryAmounts({
        selectedCategoryIds: value,
        previousCategoryIds: previousValue,
        categoryAmounts,
        total,
      }),
    );
  });

  const remaining = remainingAmount(dollarsToPennies(total), categoryAmounts);

  return {
    remainingAmount: remaining,
    categorySelect: (
      <CategoryMultiSelect form={form} categories={categories} suggestions={suggestions} />
    ),
    splitFields: (
      <CategorySplitFields form={form} categories={categories} remainingAmount={remaining} />
    ),
  };
}
