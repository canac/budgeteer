import { Card, Divider, Group, Stack, Text, Title } from "@mantine/core";
import clsx from "clsx";
import type { getOverview } from "~/functions/getOverview";
import { amountSignClassname } from "~/lib/formatters";
import { SpentProgress } from "~/shared/SpentProgress/SpentProgress";
import classes from "./FlexibleSpending.module.css";
import { formatRemaining, formatSpent } from "./formatSpending";

export type FlexibleSpendingProps = Pick<
  Awaited<ReturnType<typeof getOverview>>,
  "flexibleSpent" | "flexibleAvailable" | "monthProgressionPercentage" | "categories"
>;

export function FlexibleSpending({
  flexibleSpent,
  flexibleAvailable,
  monthProgressionPercentage,
  categories,
}: FlexibleSpendingProps) {
  const remaining = flexibleAvailable - flexibleSpent;

  return (
    <Card shadow="sm">
      <Stack gap="lg">
        <Stack gap="xs">
          <Group justify="space-between" align="baseline">
            <Title order={2} size="h3">
              Flexible Spending
            </Title>
            <Text size="xl" fw={700} className={amountSignClassname(remaining)}>
              {formatRemaining(remaining)}
            </Text>
          </Group>
          <SpentProgress
            label="Total spent"
            spent={flexibleSpent}
            budgeted={flexibleAvailable}
            pace={monthProgressionPercentage}
            size={14}
          />
          <Text size="sm" c="dimmed">
            {formatSpent(flexibleSpent, flexibleAvailable)}. The line marks today.
          </Text>
        </Stack>
        {categories.length > 0 && <Divider />}
        {categories.map(({ category, spent, available, balance }) => (
          <Stack key={category.id} gap={6}>
            <Group justify="space-between" wrap="nowrap">
              <Text truncate>{category.name}</Text>
              <Text fw={500} className={clsx(classes.amount, balance < 0 && "negative")}>
                {formatRemaining(balance)}
              </Text>
            </Group>
            <SpentProgress
              label={`${category.name} spent`}
              spent={spent}
              budgeted={available}
              pace={monthProgressionPercentage}
              size={8}
            />
            <Text size="xs" c="dimmed">
              {formatSpent(spent, available)}
            </Text>
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}
