import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, startOfMonth } from "date-fns";
import { object } from "valibot";
import {
  type ActivityRow,
  moveRow,
  moveRowInclude,
  newestFirst,
  transactionRow,
  transactionRowInclude,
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
      prisma.transaction.findMany({
        where: {
          date: {
            gte: toISODateString(startOfMonth(month)),
            lte: toISODateString(endOfMonth(month)),
          },
        },
        include: transactionRowInclude,
      }),
      prisma.move.findMany({
        where: { lines: { some: { month: monthString } } },
        include: moveRowInclude,
      }),
    ]);

    return [
      ...transactions.map((transaction) => transactionRow(transaction)),
      ...moves.map((move) =>
        moveRow(move, { listedLines: move.lines.filter((line) => line.month === monthString) }),
      ),
    ].toSorted(newestFirst);
  });
