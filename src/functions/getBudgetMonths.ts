import { createServerFn } from "@tanstack/react-start";
import { differenceInMonths, parseISO, startOfMonth, subMonths } from "date-fns";
import { range } from "~/lib/collections";
import { toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

export const getBudgetMonths = createServerFn().handler(async () => {
  const oldestBudget = await getPrisma()
    .orm.public.Budget.select("month")
    .orderBy((budget) => budget.month.asc())
    .first();
  const currentMonth = startOfMonth(new Date());
  const monthSpan = oldestBudget
    ? differenceInMonths(currentMonth, parseISO(oldestBudget.month))
    : 0;
  return range(monthSpan + 1).map((index) => toISOMonthString(subMonths(currentMonth, index)));
});
