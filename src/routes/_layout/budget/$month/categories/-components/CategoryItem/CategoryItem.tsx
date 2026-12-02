import type { ComponentProps, CSSProperties, HTMLAttributes, Ref } from "react";
import { Group, Progress, Text } from "@mantine/core";
import { IconGripVertical } from "@tabler/icons-react";
import { getRouteApi, type RegisteredRouter, type RouteById } from "@tanstack/react-router";
import clsx from "clsx";
import { formatCurrency } from "~/lib/formatters";
import { CategoryTypeIcons } from "~/shared/CategoryTypeIcons/CategoryTypeIcons";
import { MantineLink } from "~/shared/MantineLink/MantineLink";
import classes from "./CategoryItem.module.css";

const budgetRoute = getRouteApi("/_layout/budget/$month");

export type BudgetCategory = RouteById<
  RegisteredRouter["routeTree"],
  "/_layout/budget/$month"
>["types"]["loaderData"]["budgetCategories"][number];

export type CategoryViewMode = "budgeted" | "spent" | "balance";

export interface CategoryItemProps extends HTMLAttributes<HTMLDivElement> {
  budgetCategory: BudgetCategory;
  viewMode: CategoryViewMode;
  ref?: Ref<HTMLDivElement>;
  style?: CSSProperties;
  dragging?: boolean;
  /** Props for the drag handle. The handle is only shown when this is set. */
  handleProps?: ComponentProps<"div">;
}

export function CategoryItem({
  budgetCategory,
  viewMode,
  dragging,
  handleProps,
  className,
  ...props
}: CategoryItemProps) {
  const { budget } = budgetRoute.useLoaderData();

  const { budgetedAmount, spent } = budgetCategory;
  const spentRatio = budgetedAmount > 0 ? spent / budgetedAmount : spent > 0 ? Infinity : 0;

  return (
    <div className={clsx(classes.categoryItem, dragging && classes.dragging, className)} {...props}>
      {handleProps && (
        <div className={classes.dragHandle} {...handleProps}>
          <IconGripVertical size={18} stroke={1.5} />
        </div>
      )}
      <MantineLink
        to="/budget/$month/categories/$category"
        params={{
          month: budget.month,
          category: budgetCategory.categoryId,
        }}
        search
        underline="never"
        c="inherit"
      >
        <Group gap="xs">
          <Text>{budgetCategory.name}</Text>
          <CategoryTypeIcons category={budgetCategory.category} />
        </Group>
        <Text
          className={viewMode === "balance" && budgetCategory.balance < 0 ? "negative" : undefined}
        >
          {formatCurrency(
            viewMode === "budgeted"
              ? budgetCategory.budgetedAmount
              : viewMode === "spent"
                ? budgetCategory.spent
                : budgetCategory.balance,
          )}
        </Text>
      </MantineLink>
      <Progress
        className={classes.progress}
        value={spentRatio * 100}
        color={spentRatio > 1 ? "red" : "green"}
        size="sm"
        radius="xl"
      />
    </div>
  );
}
