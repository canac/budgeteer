import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { monthString, validate } from "~/lib/schemas";
import { ensureValid, validateCategoryDeletion } from "~/lib/validation";

const inputSchema = object({
  categoryId: string(),
  month: monthString(),
});

export const deleteCategory = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { categoryId, month } }) => {
    ensureValid(await validateCategoryDeletion(categoryId, month));

    await getPrisma().transaction(async (tx) => {
      await orThrow(
        tx.orm.public.Category.where({ id: categoryId }).updateFirst({ deletedMonth: month }),
      );
      await tx.orm.public.BudgetCategory.where({ categoryId })
        .where((budgetCategory) => budgetCategory.budget.some((budget) => budget.month.gte(month)))
        .deleteAll();
    });
  });
