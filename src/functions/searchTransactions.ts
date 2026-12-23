import { mapNotNullish } from "@std/collections";
import { createServerFn } from "@tanstack/react-start";
import { check, object, optional, picklist, pipe, string } from "valibot";
import type { MoveWhereInput, TransactionWhereInput } from "~/prisma/models";
import {
  type ActivityRow,
  adjustmentRow,
  moveDate,
  moveRow,
  moveRowInclude,
  newestFirst,
  transactionRow,
  transactionRowInclude,
} from "~/lib/activityRows";
import { activityTypes } from "~/lib/activityTypes";
import { pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { page, pageSize, validate } from "~/lib/schemas";
import { sortByAmount, transactionSorts } from "~/lib/transactionSort";

const inputSchema = pipe(
  object({
    fromDate: optional(string()),
    toDate: optional(string()),
    categoryId: optional(string()),
    vendor: optional(string()),
    type: optional(picklist(activityTypes)),
    accountId: optional(string()),
    page: page(),
    pageSize: pageSize(),
    sort: optional(picklist(transactionSorts)),
  }),
  check(
    (input) =>
      Object.entries(input).some(([key, value]) => key !== "sort" && typeof value === "string"),
    "At least one filter is required",
  ),
);

export const searchTransactions = createServerFn()
  .validator(validate(inputSchema))
  .handler(
    async ({
      data: { fromDate, toDate, categoryId, vendor, accountId, type, page, pageSize, sort },
    }) => {
      const prisma = getPrisma();
      const pageOf = <T>(items: T[], getAmount: (item: T) => number) =>
        (sort === "amount" ? sortByAmount(items, getAmount) : items).slice(
          (page - 1) * pageSize,
          page * pageSize,
        );

      // Moves and adjustments store months, so the database narrows by month and this checks the day
      const months = { gte: fromDate?.slice(0, 7), lte: toDate?.slice(0, 7) };
      const inRange = ({ date }: { date: string }) =>
        (!fromDate || date >= fromDate) && (!toDate || date <= toDate);

      if (type === "ADJUSTMENT") {
        // Adjustments have no vendor or bank account
        const adjustments =
          vendor || accountId
            ? []
            : await prisma.balanceAdjustment.findMany({
                where: { categoryId, month: months },
                include: { category: true },
              });
        const rows: ActivityRow[] = adjustments
          .map((adjustment) => adjustmentRow(adjustment))
          .filter((row) => inRange(row))
          .toSorted(newestFirst);
        return { transactions: pageOf(rows, (row) => row.amount), total: rows.length };
      }

      const transactionWhere = {
        date: { gte: fromDate, lte: toDate },
        ...(vendor && { vendor: { equals: vendor } }),
        ...(categoryId && { transactionCategories: { some: { categoryId } } }),
        ...(accountId && { externalTransaction: { accountId } }),
      } satisfies TransactionWhereInput;
      const moveWhere = {
        ...(type === "TRANSFER" && { leftoversMonth: null }),
        ...(type === "LEFTOVERS" && { leftoversMonth: { not: null } }),
        AND: [{ lines: { some: { month: months } } }, { lines: { some: { categoryId } } }],
      } satisfies MoveWhereInput;
      const searchTransactions = !type || type === "TRANSACTION";
      // Moves have no vendor or bank account
      const searchMoves = type !== "TRANSACTION" && !vendor && !accountId;

      // Matches come from two tables, so rank every match's sort key here and load one page
      const [transactionKeys, moveKeys] = await Promise.all([
        searchTransactions
          ? prisma.transaction.findMany({
              where: transactionWhere,
              select: { id: true, date: true, createdAt: true, amount: true },
            })
          : [],
        searchMoves
          ? prisma.move.findMany({
              where: moveWhere,
              select: {
                id: true,
                createdAt: true,
                lines: { select: { destination: true, month: true, amount: true } },
              },
            })
          : [],
      ]);
      const keys = [
        ...transactionKeys.map((key) => ({ ...key, kind: "transaction" as const })),
        ...mapNotNullish(moveKeys, ({ lines, ...key }) => {
          const destination = lines.filter((line) => line.destination);
          // Leftovers can be listed in two months, so either date can match
          const date = [moveDate(lines), moveDate(lines, destination)].find((date) =>
            inRange({ date }),
          );
          return date === undefined
            ? null
            : { ...key, date, amount: destination[0]?.amount ?? 0, kind: "move" as const };
        }),
      ].toSorted(newestFirst);
      const pageKeys = pageOf(keys, (key) => key.amount);

      const idsOf = (kind: "transaction" | "move") =>
        pluck(
          pageKeys.filter((key) => key.kind === kind),
          "id",
        );
      const [transactions, moves] = await Promise.all([
        prisma.transaction.findMany({
          where: { id: { in: idsOf("transaction") } },
          include: transactionRowInclude,
        }),
        prisma.move.findMany({ where: { id: { in: idsOf("move") } }, include: moveRowInclude }),
      ]);
      const rows = new Map<string, ActivityRow>([
        ...transactions.map(
          (transaction) => [`transaction:${transaction.id}`, transactionRow(transaction)] as const,
        ),
        ...moves.map((move) => [`move:${move.id}`, moveRow(move)] as const),
      ]);

      return {
        transactions: mapNotNullish(pageKeys, ({ kind, id, date }) => {
          const row = rows.get(`${kind}:${id}`);
          return row && { ...row, date };
        }),
        total: keys.length,
      };
    },
  );
