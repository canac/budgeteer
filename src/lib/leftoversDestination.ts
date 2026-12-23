import { addMonths } from "date-fns";
import type { Category } from "~/prisma/client";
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
      const budget = await getPrisma().budget.findFirst({
        where: { month: { lte: arrivalMonth } },
        orderBy: { month: "desc" },
        include: {
          budgetCategories: {
            where: { category: { accumulating } },
            include: { category: true },
          },
        },
      });
      return activeCategories(pluck(budget?.budgetCategories ?? [], "category"), arrivalMonth);
    }),
  );
  return destinations.flat();
}
