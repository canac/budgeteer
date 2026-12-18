import { Group, Text, Title } from "@mantine/core";
import type { TransactionSort } from "~/lib/transactionSort";
import { TransactionSortMenu } from "~/shared/TransactionSortMenu/TransactionSortMenu";

interface TransactionsHeaderProps {
  count: number;
  sort: TransactionSort;
  onSortChange: (sort: TransactionSort) => void;
}

export function TransactionsHeader({ count, sort, onSortChange }: TransactionsHeaderProps) {
  return (
    <Group justify="space-between">
      <Group gap="xs">
        <Title order={2}>Transactions</Title>
        <Text c="dimmed">{count}</Text>
      </Group>
      <TransactionSortMenu value={sort} onChange={onSortChange} />
    </Group>
  );
}
