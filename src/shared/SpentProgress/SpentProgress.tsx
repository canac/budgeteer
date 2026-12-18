import { Group, Progress, Text } from "@mantine/core";
import { formatCurrency } from "~/lib/formatters";

export interface SpentProgressProps {
  spent: number;
  budgeted: number;
}

/** "Spent $X of $Y" with a bar showing the spent share of the budget. */
export function SpentProgress({ spent, budgeted }: SpentProgressProps) {
  const percentageSpent = (budgeted === 0 ? 1 : spent / budgeted) * 100;

  return (
    <div>
      <Group justify="space-between" mb="xs">
        <Text size="sm">Spent</Text>
        <Text size="sm">
          <Text span fw="bold">
            {formatCurrency(spent)}
          </Text>{" "}
          of{" "}
          <Text span fw="bold">
            {formatCurrency(budgeted)}
          </Text>
        </Text>
      </Group>
      <Progress value={percentageSpent} color="green" flex={1} />
    </div>
  );
}
