import { createServerFn } from "@tanstack/react-start";
import { minValue, object, pipe, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  budgetCategoryId: string(),
  budgetedAmount: pipe(pennies(), minValue(0)),
});

export const setCategoryBudgetedAmount = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { budgetCategoryId, budgetedAmount } }) => {
    await orThrow(
      getPrisma()
        .orm.public.BudgetCategory.where({ id: budgetCategoryId })
        .updateFirst({ budgetedAmount }),
    );
  });
