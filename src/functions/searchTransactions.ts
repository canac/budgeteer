import { and, optionalFilters } from "@prisma/orm-postgres/orm-client";
import { mapNotNullish } from "@std/collections";
import { createServerFn } from "@tanstack/react-start";
import { check, object, optional, picklist, pipe, string } from "valibot";
import {
  type ActivityRow,
  adjustmentRow,
  moveDate,
  moveRow,
  newestFirst,
  transactionRow,
  withMoveLines,
  withSplits,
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
      const fromMonth = fromDate?.slice(0, 7);
      const toMonth = toDate?.slice(0, 7);
      const inRange = ({ date }: { date: string }) =>
        (!fromDate || date >= fromDate) && (!toDate || date <= toDate);

      if (type === "ADJUSTMENT") {
        // Adjustments have no vendor or bank account
        const adjustments =
          vendor || accountId
            ? []
            : await prisma.orm.public.BalanceAdjustment.with(optionalFilters({ categoryId }))
                .with((query) => fromMonth && query.where(({ month }) => month.gte(fromMonth)))
                .with((query) => toMonth && query.where(({ month }) => month.lte(toMonth)))
                .include("category")
                .all();
        const rows: ActivityRow[] = adjustments
          .map((adjustment) => adjustmentRow(adjustment))
          .filter((row) => inRange(row))
          .toSorted(newestFirst);
        return { transactions: pageOf(rows, (row) => row.amount), total: rows.length };
      }

      const matchingTransactions = prisma.orm.public.Transaction.with(
        (query) => fromDate !== undefined && query.where(({ date }) => date.gte(fromDate)),
      )
        .with((query) => toDate !== undefined && query.where(({ date }) => date.lte(toDate)))
        .with((query) => vendor && query.where({ vendor }))
        .with(
          (query) =>
            categoryId &&
            query.where(({ transactionCategories }) => transactionCategories.some({ categoryId })),
        )
        .with(
          (query) =>
            accountId &&
            query.where(({ externalTransaction }) => externalTransaction.some({ accountId })),
        );
      const matchingMoves = prisma.orm.public.Move.where(({ lines }) =>
        lines.some(({ month }) =>
          and(
            ...(fromMonth === undefined ? [] : [month.gte(fromMonth)]),
            ...(toMonth === undefined ? [] : [month.lte(toMonth)]),
          ),
        ),
      )
        .with((query) => type === "TRANSFER" && query.where({ leftoversMonth: null }))
        .with(
          (query) =>
            type === "LEFTOVERS" && query.where(({ leftoversMonth }) => leftoversMonth.isNotNull()),
        )
        .with(
          (query) =>
            categoryId !== undefined && query.where(({ lines }) => lines.some({ categoryId })),
        );
      const searchTransactions = !type || type === "TRANSACTION";
      // Moves have no vendor or bank account
      const searchMoves = type !== "TRANSACTION" && !vendor && !accountId;

      // Matches come from two tables, so rank every match's sort key here and load one page
      const [transactionKeys, moveKeys] = await Promise.all([
        searchTransactions
          ? matchingTransactions.select("id", "date", "createdAt", "amount").all()
          : [],
        searchMoves
          ? matchingMoves
              .select("id", "createdAt")
              .include("lines", (lines) => lines.select("destination", "month", "amount"))
              .all()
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
        prisma.orm.public.Transaction.where(({ id }) => id.in(idsOf("transaction")))
          .with(withSplits)
          .all(),
        prisma.orm.public.Move.where(({ id }) => id.in(idsOf("move")))
          .with(withMoveLines)
          .all(),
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
