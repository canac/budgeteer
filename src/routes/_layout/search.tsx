import {
  Button,
  Grid,
  Group,
  Pagination,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  enum as enumType,
  object,
  optional,
  picklist,
  pipe,
  string,
  toNumber,
  unknown,
} from "valibot";
import { getCategories } from "~/functions/getCategories";
import { getExternalAccounts } from "~/functions/getExternalAccounts";
import { getVendors } from "~/functions/getVendors";
import { searchTransactions } from "~/functions/searchTransactions";
import { transactionSorts } from "~/lib/transactionSort";
import { TransactionType } from "~/prisma/enums.ts";
import { ExternalAccountSelect } from "~/shared/ExternalAccountSelect/ExternalAccountSelect";
import { PageContainer } from "~/shared/PageContainer/PageContainer";
import { TransactionList } from "~/shared/TransactionList/TransactionList";
import { TransactionSortMenu } from "~/shared/TransactionSortMenu/TransactionSortMenu";

const PAGE_SIZE = 25;

const searchSchema = object({
  from: optional(string()),
  to: optional(string()),
  category: optional(string()),
  vendor: optional(string()),
  type: optional(enumType(TransactionType)),
  account: optional(string()),
  page: optional(pipe(unknown(), toNumber())),
  sort: optional(picklist(transactionSorts)),
});

function hasFilter(search: {
  from?: string;
  to?: string;
  category?: string;
  vendor?: string;
  type?: string;
  account?: string;
}) {
  return Object.values(search).some(Boolean);
}

export const Route = createFileRoute("/_layout/search")({
  component: SearchPage,
  validateSearch: searchSchema,
  loaderDeps: ({ search: { from, to, category, vendor, type, account, page, sort } }) => ({
    from,
    to,
    category,
    vendor,
    type,
    account,
    page,
    sort,
  }),
  loader: async ({ deps: { page, sort, ...filters } }) => {
    const [categories, vendors, allAccounts] = await Promise.all([
      getCategories(),
      getVendors(),
      getExternalAccounts(),
    ]);
    const accounts = allAccounts.filter((account) => !account.archived);
    const { transactions, total } = hasFilter(filters)
      ? await searchTransactions({
          data: {
            fromDate: filters.from,
            toDate: filters.to,
            categoryId: filters.category,
            vendor: filters.vendor,
            type: filters.type,
            accountId: filters.account,
            page,
            pageSize: PAGE_SIZE,
            sort,
          },
        })
      : { transactions: [], total: 0 };
    return { categories, vendors, accounts, transactions, total };
  },
  head: () => ({ meta: [{ title: "Search | Budgeteer" }] }),
});

function SearchPage() {
  const { categories, vendors, accounts, transactions, total } = Route.useLoaderData();
  const { page, sort = "date", ...filters } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const update = (patch: Partial<typeof filters> & { sort?: "amount" }) =>
    navigate({
      search: (prev) => {
        // Reset to the first page
        const merged = { ...prev, ...patch, page: undefined };
        return Object.fromEntries(Object.entries(merged).filter(([, value]) => value));
      },
    });

  const clear = () => navigate({ search: (prev) => ({ sort: prev.sort }) });

  const handlePageChange = (newPage: number) =>
    navigate({ search: (prev) => ({ ...prev, page: newPage }) });

  const filtered = hasFilter(filters);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <PageContainer>
      <Stack gap="xl">
        <Title order={1}>Search</Title>

        <Stack>
          <Grid>
            <Grid.Col span={{ base: 6, md: 3 }}>
              <TextInput
                type="date"
                label="From"
                value={filters.from ?? ""}
                onChange={(event) => update({ from: event.currentTarget.value })}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 6, md: 3 }}>
              <TextInput
                type="date"
                label="To"
                value={filters.to ?? ""}
                onChange={(event) => update({ to: event.currentTarget.value })}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Select
                label="Category"
                placeholder="Any category"
                miw={{ md: "16rem" }}
                clearable
                searchable
                value={filters.category ?? null}
                data={categories.map((category) => ({
                  value: category.id,
                  label: category.name,
                }))}
                onChange={(value) => update({ category: value ?? undefined })}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Select
                label="Vendor"
                placeholder="Any vendor"
                miw={{ md: "16rem" }}
                clearable
                searchable
                value={filters.vendor ?? null}
                data={vendors}
                onChange={(value) => update({ vendor: value ?? undefined })}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
              <Select
                label="Type"
                placeholder="Any type"
                clearable
                value={filters.type ?? null}
                data={[
                  { value: TransactionType.TRANSACTION, label: "Transaction" },
                  { value: TransactionType.TRANSFER, label: "Transfer" },
                  { value: TransactionType.BALANCE_ADJUSTMENT, label: "Balance Adjustment" },
                ]}
                onChange={(value) => update({ type: value ?? undefined })}
              />
            </Grid.Col>
            {accounts.length > 0 && (
              <Grid.Col span={{ base: 12, md: 5 }}>
                <ExternalAccountSelect
                  accounts={accounts}
                  value={filters.account ?? null}
                  onChange={(value) => update({ account: value ?? undefined })}
                />
              </Grid.Col>
            )}
          </Grid>

          <Group justify="space-between">
            <Group gap="sm">
              <Text c="dimmed" size="sm">
                {filtered
                  ? `${total} transaction${total === 1 ? "" : "s"}`
                  : "Set a filter to search"}
              </Text>
              <Button variant="subtle" onClick={clear} display={filtered ? "visible" : "none"}>
                Clear filters
              </Button>
            </Group>
            {filtered && (
              <TransactionSortMenu
                value={sort}
                onChange={(newSort) => update({ sort: newSort === "amount" ? newSort : undefined })}
              />
            )}
          </Group>
        </Stack>

        {filtered &&
          (transactions.length === 0 ? (
            <Text c="dimmed">No transactions found</Text>
          ) : (
            <Stack className="list-column">
              <TransactionList transactions={transactions} showCategories />
              {totalPages > 1 && (
                <Group justify="center">
                  <Pagination total={totalPages} value={page} onChange={handlePageChange} />
                </Group>
              )}
            </Stack>
          ))}
      </Stack>
    </PageContainer>
  );
}
