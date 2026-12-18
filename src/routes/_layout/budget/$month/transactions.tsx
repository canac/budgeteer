import { Card, Stack } from "@mantine/core";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { useState } from "react";
import type { TransactionSort } from "~/lib/transactionSort";
import { getBudgetTransactions } from "~/functions/getBudgetTransactions";
import { monthFormatter } from "~/lib/formatters";
import { TransactionList } from "~/shared/TransactionList/TransactionList";
import { TransactionsHeader } from "~/shared/TransactionsHeader/TransactionsHeader";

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
          <TransactionsHeader count={transactions.length} sort={sort} onSortChange={setSort} />
          <TransactionList transactions={transactions} showCategories month={month} sort={sort} />
        </Stack>
      </Card>
      <Outlet />
    </>
  );
}
