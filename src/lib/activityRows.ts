import { endOfMonth, parseISO } from "date-fns";
import invariant from "tiny-invariant";
import type { Collections } from "~/lib/createPrisma";
import type {
  BalanceAdjustment,
  Category,
  Move,
  MoveLine,
  Transaction,
  TransactionCategory,
} from "~/lib/models";
import { toISODateString } from "~/lib/iso";

type CategoryRef = Pick<Category, "id" | "name">;

interface RowBase {
  id: string;
  date: string;
  createdAt: Date;
  description: string | null;
  /** What the list shows: the whole amount, or one category's share of it */
  amount: number;
}

export interface TransactionRow extends RowBase {
  kind: "transaction";
  vendor: string;
  categories: Array<CategoryRef & { amount: number }>;
}

export interface MoveRow extends RowBase {
  kind: "move";
  /** Null when the move takes a month's leftovers */
  source: CategoryRef | null;
  /** `month` (YYYY-MM) is when the money arrives, which can be after the source month for leftovers */
  destination: CategoryRef & { month: string };
}

export interface AdjustmentRow extends RowBase {
  kind: "adjustment";
  category: CategoryRef;
}

export type ActivityRow = TransactionRow | MoveRow | AdjustmentRow;

/** Includes what `transactionRow` needs */
export const withSplits = (transactions: Collections["Transaction"]) =>
  transactions.include("transactionCategories", (splits) =>
    splits.orderBy(({ id }) => id.asc()).include("category"),
  );

/** Includes what `moveRow` needs */
export const withMoveLines = (moves: Collections["Move"]) =>
  moves.include("lines", (lines) => lines.orderBy(({ id }) => id.asc()).include("category"));

const categoryRef = ({ id, name }: CategoryRef): CategoryRef => ({ id, name });

export function transactionRow(
  transaction: Transaction & {
    transactionCategories: Array<TransactionCategory & { category: CategoryRef }>;
  },
  amount = transaction.amount,
): TransactionRow {
  return {
    kind: "transaction",
    id: transaction.id,
    date: transaction.date,
    createdAt: transaction.createdAt,
    description: transaction.description,
    amount,
    vendor: transaction.vendor,
    categories: transaction.transactionCategories.map(({ amount, category }) => ({
      ...categoryRef(category),
      amount,
    })),
  };
}

type DatedLine = Pick<MoveLine, "destination" | "month">;

/**
 * The last day of the month the move takes money from. A list that holds only the line that
 * leftovers land on next month (`listedLines`) gets the first day of that month instead.
 */
export function moveDate(lines: DatedLine[], listedLines = lines): string {
  const sourceMonth = lines.find((line) => !line.destination)?.month;
  invariant(sourceMonth, "Moves have a source line");
  const listedMonth = listedLines[0]?.month;
  return !listedMonth || listedLines.some(({ month }) => month === sourceMonth)
    ? toISODateString(endOfMonth(parseISO(sourceMonth)))
    : `${listedMonth}-01`;
}

/**
 * `listedLines` are the lines that belong to the list's month or category, and pick the date.
 * `amount` defaults to what the move sends to its destination.
 */
export function moveRow(
  move: Move & { lines: Array<MoveLine & { category: CategoryRef }> },
  { listedLines, amount }: { listedLines?: MoveLine[]; amount?: number } = {},
): MoveRow {
  const destination = move.lines.find((line) => line.destination);
  invariant(destination, `Move ${move.id} has no destination line`);
  const source = move.leftoversMonth ? null : move.lines.find((line) => !line.destination);

  return {
    kind: "move",
    id: move.id,
    date: moveDate(move.lines, listedLines),
    createdAt: move.createdAt,
    description: move.description,
    amount: amount ?? destination.amount,
    source: source ? categoryRef(source.category) : null,
    destination: { ...categoryRef(destination.category), month: destination.month },
  };
}

/** Shows only the lines that `isListed` accepts, such as one category's */
export function moveShareRow(
  move: Parameters<typeof moveRow>[0],
  isListed: (line: MoveLine) => boolean,
): MoveRow {
  const listedLines = move.lines.filter((line) => isListed(line));
  return moveRow(move, {
    listedLines,
    amount: listedLines.reduce((sum, { amount }) => sum + amount, 0),
  });
}

export function adjustmentRow(
  adjustment: BalanceAdjustment & { category: CategoryRef },
): AdjustmentRow {
  return {
    kind: "adjustment",
    id: adjustment.id,
    date: `${adjustment.month}-01`,
    createdAt: adjustment.createdAt,
    description: null,
    amount: adjustment.amount,
    category: categoryRef(adjustment.category),
  };
}

/** Orders rows by date, then by creation, newest first */
export function newestFirst(
  first: Pick<RowBase, "date" | "createdAt">,
  second: Pick<RowBase, "date" | "createdAt">,
): number {
  return (
    second.date.localeCompare(first.date) || second.createdAt.getTime() - first.createdAt.getTime()
  );
}
