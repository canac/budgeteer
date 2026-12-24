import { or } from "@prisma/orm-postgres/orm-client";
import { createServerFn } from "@tanstack/react-start";
import { subMonths } from "date-fns";
import { object, string } from "valibot";
import { applyBalanceAdjustment } from "~/lib/applyBalanceAdjustment";
import { calculateCategoryBalance } from "~/lib/calculateBalance";
import { toISOMonthString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { monthDate, pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  categoryId: string(),
  month: monthDate(),
  targetBalance: pennies(),
});

export const setCategoryStartingBalance = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { categoryId, month, targetBalance } }) => {
    const monthString = toISOMonthString(month);
    const category = await getPrisma()
      .orm.public.Category.where({ id: categoryId, accumulating: true })
      .where(({ deletedMonth }) => or(deletedMonth.isNull(), deletedMonth.gt(monthString)))
      .firstOrThrow();
    const currentBalance = await calculateCategoryBalance({ month: subMonths(month, 1), category });
    await applyBalanceAdjustment({ categoryId, month, amount: targetBalance - currentBalance });
  });
