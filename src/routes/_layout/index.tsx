import { BarChart } from "@mantine/charts";
import { Card, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { createFileRoute } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { getOverview } from "~/functions/getOverview";
import {
  amountSignClassname,
  formatCurrency,
  monthFormatter,
  percentageFormatter,
} from "~/lib/formatters";
import { MantineLink } from "~/shared/MantineLink/MantineLink";
import { PageContainer } from "~/shared/PageContainer/PageContainer";

interface ChartDatum {
  category: string;
  percentageSpent: number;
  spent: number;
  budgetedAmount: number;
}

function isChartDatum(value: unknown): value is ChartDatum {
  return typeof value === "object" && value !== null && "percentageSpent" in value;
}

function Tooltip({ payload }: { payload: ReadonlyArray<{ payload?: unknown }> }) {
  const datum: unknown = payload[0]?.payload;
  if (!isChartDatum(datum)) {
    return null;
  }

  return (
    <Paper px="md" py="sm" shadow="md" radius="md" withBorder miw={200}>
      <Text fw={500} mb="xs">
        {datum.category}
      </Text>
      <Group justify="space-between" wrap="nowrap" gap="xl">
        <Group gap="sm" wrap="nowrap">
          <svg width={12} height={12} style={{ minWidth: 12 }}>
            <circle r={6} cx={6} cy={6} fill="var(--mantine-color-green-6)" />
          </svg>
          <Text size="sm">Percentage spent</Text>
        </Group>
        <Text size="sm" c="bright">
          {percentageFormatter.format(datum.percentageSpent)}
        </Text>
      </Group>
      <Text size="sm" c="dimmed" mt={4} ml="calc(12px + var(--mantine-spacing-sm))">
        {formatCurrency(datum.spent)} of {formatCurrency(datum.budgetedAmount)}
      </Text>
    </Paper>
  );
}

export const Route = createFileRoute("/_layout/")({
  component: OverviewPage,
  loader: () => getOverview(),
  head: () => ({ meta: [{ title: "Overview | Budgeteer" }] }),
});

function OverviewPage() {
  const {
    month,
    flexibleSpent,
    flexibleBudgeted,
    monthProgressionPercentage,
    categories,
    leftoverBalance,
  } = Route.useLoaderData();
  const flexibleRemaining = flexibleBudgeted - flexibleSpent;

  const isMobile = useMediaQuery("(max-width: 48em)");

  const chartData: ChartDatum[] = [
    ...categories.map(({ category, spent, budgetedAmount }) => ({
      category: category.name,
      percentageSpent: budgetedAmount === 0 ? 1 : spent / budgetedAmount,
      spent,
      budgetedAmount,
    })),
    {
      category: "Total",
      percentageSpent: flexibleBudgeted === 0 ? 1 : flexibleSpent / flexibleBudgeted,
      spent: flexibleSpent,
      budgetedAmount: flexibleBudgeted,
    },
  ];

  return (
    <PageContainer>
      <Stack gap="xl">
        <Title order={1}>
          <MantineLink to="/budget/$month" params={{ month }} c="inherit" inherit>
            {monthFormatter.format(parseISO(month))}
          </MantineLink>
        </Title>

        <SimpleGrid cols={2}>
          <Card shadow="sm">
            <Stack gap="xs">
              <Text size="sm" c="dimmed" fw={500}>
                Flexible Remaining
              </Text>
              <Text className={amountSignClassname(flexibleRemaining)} size="xl" fw={700}>
                {formatCurrency(flexibleRemaining)}
              </Text>
            </Stack>
          </Card>

          <Card shadow="sm">
            <Stack gap="xs">
              <Text size="sm" c="dimmed" fw={500}>
                All-Time Leftovers
              </Text>
              <Text className={amountSignClassname(leftoverBalance)} size="xl" fw={700}>
                {formatCurrency(leftoverBalance)}
              </Text>
            </Stack>
          </Card>
        </SimpleGrid>

        <Card shadow="sm">
          <Stack>
            <Title order={3}>Flexible Spending</Title>
            <BarChart
              h={Math.max(300, chartData.length * 40)}
              data={chartData}
              dataKey="category"
              series={[{ name: "percentageSpent", label: "Percentage spent", color: "green.6" }]}
              referenceLines={[
                {
                  x: monthProgressionPercentage,
                  label: isMobile
                    ? percentageFormatter.format(monthProgressionPercentage)
                    : `${percentageFormatter.format(monthProgressionPercentage)} through the month`,
                  color: "red.6",
                },
              ]}
              maxBarWidth={40}
              orientation="vertical"
              valueFormatter={(value) => percentageFormatter.format(value)}
              xAxisProps={{ domain: [0, 1], allowDataOverflow: true }}
              yAxisProps={{ width: 100 }}
              tooltipProps={{ content: Tooltip }}
            />
          </Stack>
        </Card>
      </Stack>
    </PageContainer>
  );
}
