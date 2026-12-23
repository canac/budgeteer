import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, startOfMonth } from "date-fns";
import { object, string } from "valibot";
import {
  adjustmentRow,
  moveRowInclude,
  moveShareRow,
  newestFirst,
  transactionRow,
  transactionRowInclude,
} from "~/lib/activityRows";
import { calculateCategoryBalance, calculateCategoryStartingBalance } from "~/lib/calculateBalance";
import { find } from "~/lib/collections";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";
import { validateCategoryDeletion } from "~/lib/validation";

const inputSchema = object({
  month: monthDate(),
  categoryId: string(),
});

export const getBudgetCategory = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { month, categoryId } }) => {
    const prisma = getPrisma();
    const monthString = toISOMonthString(month);
    const category = await prisma.category.findUnique({
      where: {
        id: categoryId,
        OR: [{ deletedMonth: null }, { deletedMonth: { gt: monthString } }],
      },
      include: {
        budgetCategories: {
          where: {
            budget: { month: monthString },
          },
          include: {
            budget: true,
          },
        },
      },
    });
    const budgetCategory = category?.budgetCategories[0];
    if (!budgetCategory) {
      throw notFound();
    }

    const [transactions, moves, adjustments] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          date: {
            gte: toISODateString(startOfMonth(month)),
            lte: toISODateString(endOfMonth(month)),
          },
          transactionCategories: { some: { categoryId } },
        },
        include: transactionRowInclude,
      }),
      prisma.move.findMany({
        where: { lines: { some: { categoryId, month: monthString } } },
        include: moveRowInclude,
      }),
      prisma.balanceAdjustment.findMany({
        where: { categoryId, month: monthString },
        include: { category: true },
      }),
    ]);
    const rows = [
      ...transactions.map((transaction) =>
        transactionRow(
          transaction,
          find(transaction.transactionCategories, "categoryId", categoryId)?.amount,
        ),
      ),
      ...moves.map((move) =>
        moveShareRow(move, (line) => line.categoryId === categoryId && line.month === monthString),
      ),
      ...adjustments.map((adjustment) => adjustmentRow(adjustment)),
    ].toSorted(newestFirst);

    return {
      category,
      budgetCategory,
      currentBalance: await calculateCategoryBalance({ month, category }),
      startingBalance: await calculateCategoryStartingBalance({ month, category }),
      transactionTotal: rows.reduce((total, row) => total + row.amount, 0),
      transactions: rows,
      month,
      deletable: await validateCategoryDeletion(categoryId, monthString),
    };
  });
