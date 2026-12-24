import { or } from "@prisma/orm-postgres/orm-client";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { endOfMonth, startOfMonth } from "date-fns";
import { object, string } from "valibot";
import {
  adjustmentRow,
  moveShareRow,
  newestFirst,
  transactionRow,
  withMoveLines,
  withSplits,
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
    const category = await prisma.orm.public.Category.where({ id: categoryId })
      .where((category) =>
        or(category.deletedMonth.isNull(), category.deletedMonth.gt(monthString)),
      )
      .include("budgetCategories", (budgetCategories) =>
        budgetCategories
          .where((budgetCategory) => budgetCategory.budget.some({ month: monthString }))
          .include("budget"),
      )
      .first();
    const budgetCategory = category?.budgetCategories[0];
    if (!budgetCategory) {
      throw notFound();
    }

    const [transactions, moves, adjustments] = await Promise.all([
      prisma.orm.public.Transaction.where((transaction) =>
        transaction.date.gte(toISODateString(startOfMonth(month))),
      )
        .where((transaction) => transaction.date.lte(toISODateString(endOfMonth(month))))
        .where((transaction) => transaction.transactionCategories.some({ categoryId }))
        .with(withSplits)
        .all(),
      prisma.orm.public.Move.where((move) => move.lines.some({ categoryId, month: monthString }))
        .with(withMoveLines)
        .all(),
      prisma.orm.public.BalanceAdjustment.where({ categoryId, month: monthString })
        .include("category")
        .all(),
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
