import { Group, Text } from "@mantine/core";
import { formatCurrency } from "~/lib/formatters";
import { SpentProgress } from "~/shared/SpentProgress/SpentProgress";

export interface SpentSummaryProps {
  spent: number;
  budgeted: number;
}

/** "Spent $X of $Y", or only "Spent $X" when `budgeted` is negative, with a bar showing the spent share of the budget. */
export function SpentSummary({ spent, budgeted }: SpentSummaryProps) {
  return (
    <div>
      <Group justify="space-between" mb="xs">
        <Text size="sm">Spent</Text>
        <Text size="sm">
          <Text span fw="bold">
            {formatCurrency(spent)}
          </Text>
          {budgeted >= 0 && (
            <>
              {" "}
              of{" "}
              <Text span fw="bold">
                {formatCurrency(budgeted)}
              </Text>
            </>
          )}
        </Text>
      </Group>
      <SpentProgress label="Spent" spent={spent} budgeted={budgeted} />
    </div>
  );
}
