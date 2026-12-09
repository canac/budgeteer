import { createServerFn } from "@tanstack/react-start";
import { gtValue, object, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  month: string(),
  income: pipe(pennies(), gtValue(0)),
});

export const setBudgetIncome = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { month, income } }) => {
    await getPrisma().budget.updateMany({
      where: { month },
      data: { income },
    });
  });
