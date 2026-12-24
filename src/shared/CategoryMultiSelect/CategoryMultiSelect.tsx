import type { UseFormReturnType } from "@mantine/form";
import { CheckIcon, MultiSelect, Pill } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { parseISO } from "date-fns";
import { useRef } from "react";
import type { CategoryWithBalance } from "~/hooks/useCategoriesWithBalances";
import type { CategorySplitFormValues } from "~/shared/CategorySplitFields/CategorySplitFields";
import { useSortedCategories } from "~/hooks/useSortedCategories";
import { activeCategories } from "~/lib/activeCategories";
import { find } from "~/lib/collections";
import { formatCurrency, formatRelativeDate } from "~/lib/formatters";
import classes from "./CategoryMultiSelect.module.css";

const toOption = (category: CategoryWithBalance) => ({
  value: category.id,
  label: category.name,
});

interface CategorySuggestion {
  categoryId: string;
  date: string;
}

export interface CategoryMultiSelectProps {
  form: UseFormReturnType<CategorySplitFormValues>;
  /** Every category, so that selected categories missing from `month` still have names */
  categories: CategoryWithBalance[];
  /** Only categories that exist in this "YYYY-MM" month can be picked */
  month: string;
  suggestions?: CategorySuggestion[];
}

const NO_SUGGESTIONS: CategorySuggestion[] = [];

export function CategoryMultiSelect({
  form,
  categories,
  month,
  suggestions = NO_SUGGESTIONS,
}: CategoryMultiSelectProps) {
  const sortedCategories = useSortedCategories(activeCategories(categories, month));

  const recent = suggestions.length > 1 ? suggestions : [];
  const suggestedDates = new Map(recent.map(({ categoryId, date }) => [categoryId, date]));
  const suggestedCategories = recent
    .map(({ categoryId }) => find(sortedCategories, "id", categoryId))
    .filter((category) => category !== null);

  const data =
    suggestedCategories.length > 0
      ? [
          {
            group: "Recent categories",
            items: suggestedCategories.map((category) => toOption(category)),
          },
          {
            group: "All categories",
            items: sortedCategories
              .filter((category) => !suggestedDates.has(category.id))
              .map((category) => toOption(category)),
          },
        ]
      : sortedCategories.map((category) => toOption(category));

  const [opened, { open, close }] = useDisclosure(false);
  const hasPicked = useRef(false);

  return (
    <MultiSelect
      label="Category"
      data={data}
      key={form.key("selectedCategoryIds")}
      {...form.getInputProps("selectedCategoryIds")}
      required
      searchable
      dropdownOpened={opened}
      onDropdownOpen={open}
      onDropdownClose={close}
      onOptionSubmit={() => {
        if (!hasPicked.current) {
          // Optimize for the single-category case and close after the first pick
          hasPicked.current = true;
          close();
        }
      }}
      classNames={{ groupLabel: classes.groupLabel }}
      renderPill={({ value, onRemove, disabled }) => (
        <Pill withRemoveButton onRemove={onRemove} disabled={disabled}>
          {value !== undefined && find(categories, "id", value)?.name}
        </Pill>
      )}
      renderOption={({ option, checked }) => {
        const category = find(categories, "id", option.value);
        const date = suggestedDates.get(option.value);
        return (
          category && (
            <div className={classes.optionRow}>
              {checked && <CheckIcon className={classes.checkIcon} />}
              <span>
                {option.label}
                {category.balance !== undefined && ` (${formatCurrency(category.balance)})`}
              </span>
              {date && (
                <span className={classes.optionDate}>{formatRelativeDate(parseISO(date))}</span>
              )}
            </div>
          )
        );
      }}
    />
  );
}
