import { createServerFn } from "@tanstack/react-start";
import { minValue, object, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  budgetCategoryId: string(),
  budgetedAmount: pipe(pennies(), minValue(0)),
});

export const setCategoryBudgetedAmount = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { budgetCategoryId, budgetedAmount } }) => {
    await getPrisma().budgetCategory.update({
      where: {
        id: budgetCategoryId,
      },
      data: { budgetedAmount },
    });
  });
