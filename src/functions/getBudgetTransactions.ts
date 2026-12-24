import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, startOfMonth } from "date-fns";
import { object } from "valibot";
import {
  type ActivityRow,
  moveRow,
  newestFirst,
  transactionRow,
  withMoveLines,
  withSplits,
} from "~/lib/activityRows";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";

const inputSchema = object({
  month: monthDate(),
});

export const getBudgetTransactions = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { month } }): Promise<ActivityRow[]> => {
    const prisma = getPrisma();
    const monthString = toISOMonthString(month);
    const [transactions, moves] = await Promise.all([
      prisma.orm.public.Transaction.where((transaction) =>
        transaction.date.gte(toISODateString(startOfMonth(month))),
      )
        .where((transaction) => transaction.date.lte(toISODateString(endOfMonth(month))))
        .with(withSplits)
        .all(),
      prisma.orm.public.Move.where((move) => move.lines.some({ month: monthString }))
        .with(withMoveLines)
        .all(),
    ]);

    return [
      ...transactions.map((transaction) => transactionRow(transaction)),
      ...moves.map((move) =>
        moveRow(move, { listedLines: move.lines.filter((line) => line.month === monthString) }),
      ),
    ].toSorted(newestFirst);
  });
