import { addMonths } from "date-fns";
import type { Category } from "~/lib/models";
import { activeCategories } from "~/lib/activeCategories";
import { pluck } from "~/lib/collections";
import { toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";

/** The month that `month`'s leftovers reach a category: the same month for funds, or the next one */
export const leftoversArrivalMonth = (
  { accumulating }: Pick<Category, "accumulating">,
  month: Date,
) => toISOMonthString(accumulating ? month : addMonths(month, 1));

/** The categories that are in the budget of the month that `month`'s leftovers would reach them */
export async function getLeftoversDestinations(month: Date): Promise<Category[]> {
  const destinations = await Promise.all(
    [true, false].map(async (accumulating) => {
      const arrivalMonth = leftoversArrivalMonth({ accumulating }, month);
      // A month without a budget yet will copy the latest one before it
      const budget = await getPrisma()
        .orm.public.Budget.where((row) => row.month.lte(arrivalMonth))
        .orderBy((row) => row.month.desc())
        .include("budgetCategories", (budgetCategories) =>
          budgetCategories
            .where(({ category }) => category.some({ accumulating }))
            .orderBy(({ category }) => category.sortOrder.asc())
            .include("category"),
        )
        .first();
      return activeCategories(pluck(budget?.budgetCategories ?? [], "category"), arrivalMonth);
    }),
  );
  return destinations.flat();
}
