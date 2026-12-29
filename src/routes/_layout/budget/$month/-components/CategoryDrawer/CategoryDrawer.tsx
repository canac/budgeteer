import { Divider, Drawer, Group, Stack, Text, Title } from "@mantine/core";
import { IconHistory } from "@tabler/icons-react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import clsx from "clsx";
import { parseISO, subMonths } from "date-fns";
import { useState } from "react";
import type { TransactionSort } from "~/lib/transactionSort";
import type { loadCategoryDrawer } from "~/routes/_layout/budget/$month/-lib/categoryDrawerRoute";
import { setCategoryBalance } from "~/functions/setCategoryBalance";
import { setCategoryBudgetedAmount } from "~/functions/setCategoryBudgetedAmount";
import { setCategoryStartingBalance } from "~/functions/setCategoryStartingBalance";
import { useOpened } from "~/hooks/useOpened";
import { amountSignClassname, monthOnlyFormatter } from "~/lib/formatters";
import { useEditableAmount } from "~/routes/_layout/budget/$month/-hooks/useEditableAmount";
import { CategoryHeading } from "~/shared/CategoryHeading/CategoryHeading";
import { Clickable } from "~/shared/Clickable/Clickable";
import { EditIcon } from "~/shared/EditIcon/EditIcon";
import { ListRow } from "~/shared/List/List";
import { MantineActionIconLink } from "~/shared/MantineActionIconLink/MantineActionIconLink";
import { SpentSummary } from "~/shared/SpentSummary/SpentSummary";
import { TransactionList } from "~/shared/TransactionList/TransactionList";
import { TransactionSortMenu } from "~/shared/TransactionSortMenu/TransactionSortMenu";
import { AddTransactionButton } from "./AddTransactionButton";
import { AddTransferButton } from "./AddTransferButton";
import classes from "./CategoryDrawer.module.css";

interface CategoryDrawerProps {
  budgetCategory: Awaited<ReturnType<typeof loadCategoryDrawer>>["budgetCategory"];
  month: string;
  category: string;
}

export function CategoryDrawer({ budgetCategory, month, category }: CategoryDrawerProps) {
  const router = useRouter();
  const navigate = useNavigate();
  const [sort, setSort] = useState<TransactionSort>("date");
  const { close, modalProps } = useOpened({
    onClose: () => navigate({ to: "..", search: true }),
  });

  const handleSaveBudgetedAmount = async (newAmount: number) => {
    await setCategoryBudgetedAmount({
      data: {
        budgetCategoryId: budgetCategory.budgetCategory.id,
        budgetedAmount: newAmount,
      },
    });
    await router.invalidate();
  };

  const handleSaveBalance = async (newBalance: number) => {
    await setCategoryBalance({
      data: {
        categoryId: budgetCategory.category.id,
        month,
        targetBalance: newBalance,
      },
    });
    await router.invalidate();
  };

  const handleSaveStartingBalance = async (newBalance: number) => {
    await setCategoryStartingBalance({
      data: {
        categoryId: budgetCategory.category.id,
        month,
        targetBalance: newBalance,
      },
    });
    await router.invalidate();
  };

  const { budgetedAmount } = budgetCategory.budgetCategory;
  const previousMonthBalance = budgetCategory.startingBalance - budgetedAmount;
  const currentBalance = useEditableAmount({
    className: clsx(classes.balance, amountSignClassname(budgetCategory.currentBalance)),
    editable: budgetCategory.category.accumulating,
    amount: budgetCategory.currentBalance,
    saveAmount: handleSaveBalance,
  });
  const budgeted = useEditableAmount({
    className: amountSignClassname(budgetedAmount),
    amount: budgetedAmount,
    saveAmount: handleSaveBudgetedAmount,
  });
  const startingBalance = useEditableAmount({
    className: amountSignClassname(previousMonthBalance),
    amount: previousMonthBalance,
    saveAmount: handleSaveStartingBalance,
  });
  const monthDate = parseISO(month);
  const transactionRows = (
    <>
      <ListRow
        className={classes.startingBalance}
        title="Budgeted this month"
        value={budgeted.field}
        onClick={budgeted.edit}
      />
      {budgetCategory.category.accumulating && (
        <ListRow
          title={`${monthOnlyFormatter.format(subMonths(monthDate, 1))} balance`}
          value={startingBalance.field}
          onClick={startingBalance.edit}
        />
      )}
    </>
  );

  return (
    <Drawer.Root {...modalProps} position="right" size="xl">
      <Drawer.Overlay />
      <Drawer.Content>
        <Drawer.Header>
          <CategoryHeading
            category={budgetCategory.category}
            deletable={budgetCategory.deletable}
            month={month}
            onSave={() => router.invalidate()}
            onDelete={close}
            renderHeading={(name) => <Drawer.Title>{name}</Drawer.Title>}
          />
          <Drawer.CloseButton />
        </Drawer.Header>
        <Drawer.Body>
          <Stack gap="lg">
            <Clickable onClick={currentBalance.edit}>
              <Text size="xs" fw="bold" c="dimmed">
                Current Balance
              </Text>
              <Group gap={0} wrap="nowrap">
                {currentBalance.field}
                {currentBalance.edit && !currentBalance.editing && <EditIcon size={28} />}
              </Group>
            </Clickable>

            <SpentSummary
              spent={-budgetCategory.transactionTotal}
              budgeted={budgetCategory.startingBalance}
            />

            <Divider />

            <div>
              <Group justify="space-between">
                <Title order={3}>
                  <Group gap="xs">
                    Transactions
                    {budgetCategory.category.deletedMonth === null && (
                      <>
                        <AddTransactionButton initialCategoryId={budgetCategory.category.id} />
                        <AddTransferButton sourceCategoryId={budgetCategory.category.id} />
                      </>
                    )}
                    <MantineActionIconLink
                      variant="subtle"
                      size="lg"
                      aria-label="Full History"
                      to="/category/$category"
                      params={{ category }}
                    >
                      <IconHistory />
                    </MantineActionIconLink>
                  </Group>
                </Title>
                <TransactionSortMenu value={sort} onChange={setSort} />
              </Group>
              <TransactionList
                transactions={budgetCategory.transactions}
                extraRows={transactionRows}
                sort={sort}
              />
            </div>
          </Stack>
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
}
