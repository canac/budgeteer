import { Button, Card, Group, Select, Stack, Switch, Text, Title } from "@mantine/core";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import clsx from "clsx";
import { parseISO, subMonths } from "date-fns";
import { useState } from "react";
import { object, optional, picklist, pipe, string, toBoolean, unknown } from "valibot";
import type { TransactionSort } from "~/lib/transactionSort";
import { getCategoryHistory } from "~/functions/getCategoryHistory";
import { useToday } from "~/hooks/useToday";
import { range as makeRange } from "~/lib/collections";
import {
  amountSignClassname,
  formatCurrency,
  monthFormatter,
  monthOnlyFormatter,
} from "~/lib/formatters";
import { toISOMonthString } from "~/lib/iso";
import { CategoryHeading } from "~/shared/CategoryHeading/CategoryHeading";
import { PageContainer } from "~/shared/PageContainer/PageContainer";
import { SpentProgress } from "~/shared/SpentProgress/SpentProgress";
import { TransactionList } from "~/shared/TransactionList/TransactionList";
import { TransactionSortMenu } from "~/shared/TransactionSortMenu/TransactionSortMenu";
import classes from "./$category.module.css";
import { CategoryHistoryChart } from "./-components/CategoryHistoryChart/CategoryHistoryChart";

const ranges = ["current", "last1", "last3", "last6", "last12"] as const;
type Range = (typeof ranges)[number];
const DEFAULT_RANGE: Range = "last12";

const searchSchema = object({
  range: optional(picklist(ranges)),
  month: optional(string()),
  transfers: optional(pipe(unknown(), toBoolean())),
});

function getRangeMonths(range: Range) {
  const currentDate = new Date();
  if (range === "current") {
    const month = toISOMonthString(currentDate);
    return { startMonth: month, endMonth: month };
  }
  const count = Number(range.slice(4));
  return {
    startMonth: toISOMonthString(subMonths(currentDate, count)),
    endMonth: toISOMonthString(subMonths(currentDate, 1)),
  };
}

export const Route = createFileRoute("/_layout/category/$category")({
  component: CategoryHistoryPage,
  validateSearch: searchSchema,
  loaderDeps: ({ search: { range, month, transfers } }) => ({
    range,
    month,
    transfers,
  }),
  loader: ({ params: { category }, deps: { range = DEFAULT_RANGE, month, transfers = false } }) => {
    const { startMonth, endMonth } = month
      ? { startMonth: month, endMonth: month }
      : getRangeMonths(range);
    return getCategoryHistory({
      data: {
        categoryId: category,
        startMonth,
        endMonth,
        includeTransfers: transfers,
      },
    });
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.category.name ?? "Category"} | Budgeteer` }],
  }),
});

const rangeOptions: Array<{ value: Range; label: string }> = [
  { value: "current", label: "This month" },
  { value: "last1", label: "Last month" },
  { value: "last3", label: "Last 3 months" },
  { value: "last6", label: "Last 6 months" },
  { value: "last12", label: "Last 12 months" },
];

function getMonthOptions(
  today: Date,
  budgetMonths: string[],
): Array<{ value: string; label: string }> {
  return makeRange(12)
    .map((offset) => subMonths(today, offset))
    .filter((date) => budgetMonths.includes(toISOMonthString(date)))
    .map((date) => {
      const formatter =
        date.getFullYear() === today.getFullYear() ? monthOnlyFormatter : monthFormatter;
      return { value: toISOMonthString(date), label: formatter.format(date) };
    });
}

function CategoryHistoryPage() {
  const categoryHistory = Route.useLoaderData();
  const { range = DEFAULT_RANGE, month, transfers = false } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const router = useRouter();
  const today = useToday();
  const currentMonth = toISOMonthString(today);
  const [sort, setSort] = useState<TransactionSort>("date");

  const { startMonth, endMonth, totalBudgeted, totalSpent, currentBalance } = categoryHistory;
  const startMonthFormatted = monthFormatter.format(parseISO(startMonth));
  const endMonthFormatted = monthFormatter.format(parseISO(endMonth));

  return (
    <PageContainer size="xl">
      <Stack gap="xl">
        <Group justify="space-between" align="flex-start">
          <div>
            <CategoryHeading
              category={categoryHistory.category}
              deletable={categoryHistory.deletable}
              month={currentMonth}
              onSave={() => router.invalidate()}
              onDelete={() => navigate({ to: "/budget/$month", params: { month: currentMonth } })}
              renderHeading={(name) => (
                <Title order={1} size="2.5rem" fw="bold">
                  {name}
                </Title>
              )}
            />
            <Text size="lg" c="dimmed">
              {startMonth === endMonth
                ? startMonthFormatted
                : `${startMonthFormatted} - ${endMonthFormatted}`}
            </Text>
          </div>
        </Group>

        <Stack>
          <Group gap="xs">
            {rangeOptions.map((option) => (
              <Button
                key={option.value}
                variant={!month && range === option.value ? "filled" : "outline"}
                size="sm"
                onClick={() =>
                  navigate({
                    search: (prev) => ({
                      ...prev,
                      range: option.value === DEFAULT_RANGE ? undefined : option.value,
                      month: undefined,
                    }),
                  })
                }
              >
                {option.label}
              </Button>
            ))}
            <Select
              size="sm"
              placeholder="Choose a month"
              aria-label="Month"
              clearable
              value={month ?? null}
              data={getMonthOptions(today, categoryHistory.budgetMonths)}
              onChange={(value) =>
                navigate({
                  search: (prev) => ({ ...prev, range: undefined, month: value ?? undefined }),
                })
              }
            />
          </Group>

          <Group gap="xl">
            <Switch
              label="Include transfers"
              checked={transfers}
              onChange={(event) =>
                navigate({
                  search: (prev) => ({ ...prev, transfers: event.target.checked || undefined }),
                })
              }
            />
          </Group>
        </Stack>

        <Card>
          <Stack gap="lg">
            <div>
              <Text size="xs" fw="bold" c="dimmed">
                Current Balance
              </Text>
              <Text className={clsx(classes.balance, amountSignClassname(currentBalance))}>
                {formatCurrency(currentBalance)}
              </Text>
            </div>
            <SpentProgress spent={totalSpent} budgeted={totalBudgeted} />
          </Stack>
        </Card>

        <Card>
          <Stack>
            <Title order={3}>Monthly Breakdown</Title>
            <CategoryHistoryChart monthlyData={categoryHistory.monthlyBreakdown} />
          </Stack>
        </Card>

        <div className="list-column">
          <Group justify="space-between" mb="md">
            <Title order={3}>Transaction History</Title>
            <TransactionSortMenu value={sort} onChange={setSort} />
          </Group>
          <TransactionList transactions={categoryHistory.transactions} sort={sort} />
        </div>
      </Stack>
    </PageContainer>
  );
}
