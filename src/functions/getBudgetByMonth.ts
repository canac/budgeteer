import { or } from "@prisma/orm-postgres/orm-client";
import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { isAfter, isBefore, parseISO, startOfMonth } from "date-fns";
import invariant from "tiny-invariant";
import { object } from "valibot";
import { copyBudget, withCategories } from "~/lib/budgets";
import { calculateBalances } from "~/lib/calculateBalance";
import { find, pluck } from "~/lib/collections";
import { toISOMonthString } from "~/lib/iso";
import { getLeftoversDestinations } from "~/lib/leftoversDestination";
import { getPrisma } from "~/lib/prisma";
import { monthDate, validate } from "~/lib/schemas";
import { getFirstMonth } from "./getFirstMonth";

async function getBudget(requestedMonth: Date) {
  const prisma = getPrisma();
  const currentMonth = startOfMonth(new Date());
  const currentMonthString = toISOMonthString(currentMonth);
  if (isAfter(requestedMonth, currentMonth)) {
    // A future month was requested, so redirect to the current month
    throw redirect({
      to: "/budget/$month",
      params: { month: currentMonthString },
    });
  }

  const requestedMonthString = toISOMonthString(requestedMonth);
  const actualBudget = await prisma.orm.public.Budget.where({ month: requestedMonthString })
    .with(withCategories)
    .first();
  if (actualBudget) {
    return actualBudget;
  }

  const initialBudgetMonth = await getFirstMonth();
  if (!initialBudgetMonth) {
    // Regardless of the requested month, create the initial budget for the current month and redirect to it
    await prisma.orm.public.Budget.create({ month: currentMonthString, income: 0 });
    throw redirect({
      to: "/budget/$month",
      params: { month: currentMonthString },
    });
  }

  if (isBefore(requestedMonth, parseISO(initialBudgetMonth))) {
    // A month before the initial budget was requested, so redirect to the initial budget
    throw redirect({
      to: "/budget/$month",
      params: { month: initialBudgetMonth },
    });
  }

  // Clone the first budget before the requested month
  const sourceBudget = await prisma.orm.public.Budget.where((budget) =>
    budget.month.lt(requestedMonthString),
  )
    .include("budgetCategories")
    .orderBy((budget) => budget.month.desc())
    .first();
  invariant(sourceBudget, "No source budget found");
  return copyBudget(sourceBudget, requestedMonthString);
}

const inputSchema = object({
  month: monthDate(),
});

export const getBudgetByMonth = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { month } }) => {
    const budget = await getBudget(month);
    const totalBudgetedAmount = budget.budgetCategories.reduce(
      (sum, budgetCategory) => sum + budgetCategory.budgetedAmount,
      0,
    );

    const monthString = toISOMonthString(month);
    const [budgetCategories, leftoversMoveLines, destinations] = await Promise.all([
      calculateBalances(budget.budgetCategories, month),
      getPrisma()
        .orm.public.MoveLine.where({ destination: true })
        .where((line) => line.move.some({ leftoversMonth: monthString }))
        .where((line) =>
          line.category.some((category) =>
            or(category.deletedMonth.isNull(), category.deletedMonth.gt(monthString)),
          ),
        )
        .select("categoryId")
        .all(),
      getLeftoversDestinations(month),
    ]);
    const leftoversDestinations = destinations.map(({ id, name, accumulating }) => ({
      id,
      name,
      /** Null for regular categories, since leftovers reach them next month */
      balance: accumulating ? (find(budgetCategories, "categoryId", id)?.balance ?? null) : null,
    }));
    const leftoverRemaining = budgetCategories
      .filter((budgetCategory) => !budgetCategory.category.accumulating)
      .reduce((sum, budgetCategory) => sum + budgetCategory.balance, 0);
    return {
      budget,
      month: monthString,
      totalBudgetedAmount,
      leftoverRemaining,
      leftoversDestinationIds: pluck(leftoversMoveLines, "categoryId"),
      leftoversDestinations,
      budgetCategories: budgetCategories.map((budgetCategory) => ({
        ...budgetCategory,
        name: budgetCategory.category.name,
      })),
    };
  });
