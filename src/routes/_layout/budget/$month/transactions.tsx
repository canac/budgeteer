import { Card, Group, Stack, Text, Title } from "@mantine/core";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { useState } from "react";
import type { TransactionSort } from "~/lib/transactionSort";
import { getBudgetTransactions } from "~/functions/getBudgetTransactions";
import { monthFormatter } from "~/lib/formatters";
import { TransactionList } from "~/shared/TransactionList/TransactionList";
import { TransactionSortMenu } from "~/shared/TransactionSortMenu/TransactionSortMenu";

export const Route = createFileRoute("/_layout/budget/$month/transactions")({
  component: TransactionsPage,
  loader: async ({ params: { month } }) => {
    const transactions = await getBudgetTransactions({ data: { month } });
    return { transactions };
  },
  head: ({ params }) => {
    const month = monthFormatter.format(parseISO(params.month));
    return {
      meta: [{ title: `Transactions - ${month} | Budgeteer` }],
    };
  },
});

function TransactionsPage() {
  const { transactions } = Route.useLoaderData();
  const { month } = Route.useParams();
  const [sort, setSort] = useState<TransactionSort>("date");

  return (
    <>
      <Card shadow="sm">
        <Stack gap="xs">
          <Group justify="space-between">
            <Group gap="xs">
              <Title order={2}>Transactions</Title>
              <Text c="dimmed">{transactions.length}</Text>
            </Group>
            <TransactionSortMenu value={sort} onChange={setSort} />
          </Group>
          <TransactionList transactions={transactions} showCategories month={month} sort={sort} />
        </Stack>
      </Card>
      <Outlet />
    </>
  );
}
