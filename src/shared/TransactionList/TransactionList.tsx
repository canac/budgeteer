import { Badge, type BadgeProps, Text, ThemeIcon } from "@mantine/core";
import { IconArrowsRightLeft, IconPencilDollar } from "@tabler/icons-react";
import { createLink, linkOptions, useRouter } from "@tanstack/react-router";
import clsx from "clsx";
import { parseISO } from "date-fns";
import { forwardRef, type ReactNode, useState } from "react";
import type { ActivityRow, TransactionRow } from "~/lib/activityRows";
import type { Category } from "~/prisma/client";
import type { TransactionModalProps } from "~/shared/TransactionModal/TransactionModal";
import type { EditTransfer, TransferModalProps } from "~/shared/TransferModal/TransferModal";
import { getMove } from "~/functions/getMove";
import { getTransaction } from "~/functions/getTransaction";
import { activityLabels } from "~/lib/activityTypes";
import { formatCurrency, shortDateFormatter } from "~/lib/formatters";
import { preloadOnHover } from "~/lib/preloadOnHover";
import { sortByAmount, type TransactionSort } from "~/lib/transactionSort";
import { List, ListRow } from "~/shared/List/List";
import {
  DynamicTransactionModal,
  preloadTransactionModal,
} from "~/shared/TransactionModal/DynamicTransactionModal";
import {
  DynamicTransferModal,
  preloadTransferModal,
} from "~/shared/TransferModal/DynamicTransferModal";
import classes from "./TransactionList.module.css";

type CategoryRef = Pick<Category, "id" | "name">;

interface TransactionListProps {
  className?: string;
  transactions: ActivityRow[];
  extraRows?: ReactNode;
  showCategories?: boolean;
  month?: string;
  /** Sorts client-side; omit when the transactions arrive already sorted. */
  sort?: TransactionSort;
}

const CategoryBadgeLink = createLink(
  forwardRef<HTMLAnchorElement, BadgeProps>((props, ref) => (
    <Badge
      className={classes.categoryBadge}
      ref={ref}
      component="a"
      variant="light"
      color="gray"
      size="lg"
      tt="none"
      {...props}
    />
  )),
);

interface CategoryBadgeProps {
  month?: string;
  category: CategoryRef;
  color?: BadgeProps["color"];
}

function CategoryBadge({ month, category, color = "gray" }: CategoryBadgeProps) {
  const link = month
    ? linkOptions({
        to: "/budget/$month/transactions/$category",
        params: { month, category: category.id },
        search: true,
      })
    : linkOptions({
        to: "/category/$category",
        params: { category: category.id },
      });

  return (
    <CategoryBadgeLink {...link} color={color}>
      {category.name}
    </CategoryBadgeLink>
  );
}

function TransferSourceBadge({
  category,
  ...props
}: Omit<CategoryBadgeProps, "category"> & { category?: CategoryRef | null }) {
  if (category) {
    return <CategoryBadge category={category} {...props} />;
  }

  return (
    <Badge
      className={classes.categoryBadge}
      variant="light"
      color={props.color}
      size="lg"
      tt="none"
    >
      Leftovers
    </Badge>
  );
}

type Editing = { readOnlyReason?: string } & (
  | { type: "transaction"; transaction: NonNullable<TransactionModalProps["editingTransaction"]> }
  | { type: "transfer"; transfer: NonNullable<TransferModalProps["editingTransfer"]> }
);

const readOnlyReasons: Partial<Record<EditTransfer["type"], string>> = {
  LEFTOVERS: "Cannot edit leftovers transfers",
  ADJUSTMENT: "Cannot edit balance adjustments",
};

const transferIcons: Record<EditTransfer["type"], ReactNode> = {
  TRANSFER: <IconArrowsRightLeft />,
  LEFTOVERS: <IconArrowsRightLeft />,
  ADJUSTMENT: <IconPencilDollar />,
};

function transferType(row: Exclude<ActivityRow, TransactionRow>): EditTransfer["type"] {
  if (row.kind === "adjustment") {
    return "ADJUSTMENT";
  }
  return row.source ? "TRANSFER" : "LEFTOVERS";
}

function RowCategories({ row, month }: { row: ActivityRow; month?: string }) {
  if (row.kind === "transaction") {
    return row.categories.map((category) => (
      <CategoryBadge key={category.id} month={month} category={category} />
    ));
  }
  if (row.kind === "adjustment") {
    return <CategoryBadge month={month} category={row.category} />;
  }
  return (
    <>
      <TransferSourceBadge month={month} category={row.source} color="orange" />
      {" → "}
      <CategoryBadge
        month={month && row.destination.month}
        category={row.destination}
        color="teal"
      />
    </>
  );
}

export function TransactionList({
  className,
  transactions,
  extraRows,
  showCategories,
  month,
  sort,
}: TransactionListProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);

  const handleUpdate = () => router.invalidate();
  const sortedTransactions =
    sort === "amount" ? sortByAmount(transactions, (row) => row.amount) : transactions;

  const handleEdit = async (row: ActivityRow) => {
    if (row.kind === "transaction") {
      const transaction = await getTransaction({ data: { id: row.id } });
      setEditing({ type: "transaction", transaction });
      return;
    }

    const shared = { type: transferType(row), date: row.date };
    const transfer =
      row.kind === "move"
        ? { ...shared, ...(await getMove({ data: { id: row.id } })) }
        : {
            ...shared,
            id: row.id,
            description: row.description,
            amount: row.amount,
            sourceCategoryId: null,
            destinationCategoryId: row.category.id,
          };
    setEditing({ type: "transfer", transfer, readOnlyReason: readOnlyReasons[transfer.type] });
  };

  return (
    <>
      {editing?.type === "transaction" && (
        <DynamicTransactionModal
          onClose={() => setEditing(null)}
          editingTransaction={editing.transaction}
          onSave={handleUpdate}
          onDelete={handleUpdate}
          readOnlyReason={editing.readOnlyReason}
        />
      )}
      {editing?.type === "transfer" && (
        <DynamicTransferModal
          onClose={() => setEditing(null)}
          editingTransfer={editing.transfer}
          onSave={handleUpdate}
          onDelete={handleUpdate}
          readOnlyReason={editing.readOnlyReason}
        />
      )}
      <List className={clsx(classes.root, className)}>
        {sortedTransactions.map((row) => (
          <ListRow
            key={`${row.kind}-${row.id}`}
            icon={
              row.kind !== "transaction" && (
                <ThemeIcon className={classes.transactionType}>
                  {transferIcons[transferType(row)]}
                </ThemeIcon>
              )
            }
            title={row.kind === "transaction" ? row.vendor : activityLabels[transferType(row)]}
            meta={
              <>
                {shortDateFormatter.format(parseISO(row.date))}
                {row.description && (
                  <Text span inherit fs="italic">
                    {` · ${row.description}`}
                  </Text>
                )}
              </>
            }
            tags={showCategories ? <RowCategories row={row} month={month} /> : undefined}
            value={
              <Text className={row.kind !== "move" && row.amount >= 0 ? "positive" : undefined}>
                {formatCurrency(row.amount)}
              </Text>
            }
            {...preloadOnHover(
              row.kind === "transaction" ? preloadTransactionModal : preloadTransferModal,
            )}
            onClick={() => handleEdit(row)}
          />
        ))}
        {extraRows}
      </List>
    </>
  );
}
