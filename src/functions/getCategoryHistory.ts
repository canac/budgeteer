import { and } from "@prisma/orm-postgres/orm-client";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { endOfMonth } from "date-fns";
import { boolean, object, optional, string } from "valibot";
import {
  moveShareRow,
  newestFirst,
  transactionRow,
  withMoveLines,
  withSplits,
} from "~/lib/activityRows";
import { calculateCategoryBalance } from "~/lib/calculateBalance";
import { find, pluck } from "~/lib/collections";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";
import { validateCategoryDeletion } from "~/lib/validation";

const inputSchema = object({
  categoryId: string(),
  startMonth: monthDate(),
  endMonth: monthDate(),
  includeTransfers: optional(boolean(), false),
});

export const getCategoryHistory = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { categoryId, startMonth, endMonth, includeTransfers } }) => {
    const prisma = getPrisma();
    const category = await prisma.orm.public.Category.first({ id: categoryId });
    if (!category) {
      throw notFound();
    }

    const startMonthString = toISOMonthString(startMonth);
    const endMonthString = toISOMonthString(endMonth);
    const [transactions, moves, budgetCategories, budgetMonths, deletable, currentBalance] =
      await Promise.all([
        prisma.orm.public.Transaction.where((transaction) =>
          transaction.date.gte(toISODateString(startMonth)),
        )
          .where((transaction) => transaction.date.lte(toISODateString(endOfMonth(endMonth))))
          .where((transaction) => transaction.transactionCategories.some({ categoryId }))
          .with(withSplits)
          .all(),
        includeTransfers
          ? prisma.orm.public.Move.where((move) =>
              move.lines.some((line) =>
                and(
                  line.categoryId.eq(categoryId),
                  line.month.gte(startMonthString),
                  line.month.lte(endMonthString),
                ),
              ),
            )
              .with(withMoveLines)
              .all()
          : [],
        prisma.orm.public.BudgetCategory.where({ categoryId })
          .where((budgetCategory) =>
            budgetCategory.budget.some((budget) =>
              and(budget.month.gte(startMonthString), budget.month.lte(endMonthString)),
            ),
          )
          .orderBy((budgetCategory) => budgetCategory.budget.month.asc())
          .include("budget")
          .all(),
        prisma.orm.public.Budget.where((budget) => budget.budgetCategories.some({ categoryId }))
          .select("month")
          .all(),
        validateCategoryDeletion(categoryId, toISOMonthString(new Date())),
        calculateCategoryBalance({ month: new Date(), category }),
      ]);
    const startBudgetCategory = budgetCategories[0];
    if (!startBudgetCategory) {
      throw notFound();
    }

    const totalBudgeted = budgetCategories.reduce(
      (sum, budgetCategory) => sum + budgetCategory.budgetedAmount,
      0,
    );

    const countsHere = (line: { categoryId: string; month: string }) =>
      line.categoryId === categoryId &&
      line.month >= startMonthString &&
      line.month <= endMonthString;
    // Each amount is this category's share, keyed by the budget month it counts toward
    const activity = [
      ...transactions.map((transaction) => ({
        month: transaction.date.slice(0, 7),
        amount: find(transaction.transactionCategories, "categoryId", categoryId)?.amount ?? 0,
      })),
      ...moves.flatMap(({ lines }) => lines.filter((line) => countsHere(line))),
    ];
    const totalSpent = -activity.reduce((sum, { amount }) => sum + amount, 0);

    const monthlyBreakdown = budgetCategories.map(({ budget, budgetedAmount }) => {
      const { month } = budget;
      const spent = -activity
        .filter((entry) => entry.month === month)
        .reduce((sum, { amount }) => sum + amount, 0);

      return {
        month,
        budgeted: budgetedAmount,
        spent,
      };
    });

    const rows = [
      ...transactions.map((transaction) =>
        transactionRow(
          transaction,
          find(transaction.transactionCategories, "categoryId", categoryId)?.amount,
        ),
      ),
      ...moves.map((move) => moveShareRow(move, (line) => countsHere(line))),
    ].toSorted(newestFirst);

    return {
      category,
      startMonth: startBudgetCategory.budget.month,
      endMonth: endMonthString,
      transactions: rows,
      totalBudgeted,
      totalSpent,
      currentBalance,
      monthlyBreakdown,
      budgetMonths: pluck(budgetMonths, "month"),
      deletable,
    };
  });
