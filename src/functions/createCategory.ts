import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, minValue, object, optional, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { monthString, pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  month: monthString(),
  name: pipe(string(), minLength(1)),
  budgetedAmount: optional(pipe(pennies(), minValue(0)), 0),
  accumulating: optional(boolean()),
  flexible: optional(boolean()),
});

export const createCategory = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { month, name, budgetedAmount, accumulating, flexible } }) => {
    const prisma = getPrisma();
    const budget = await prisma.budget.findFirstOrThrow({
      where: { month },
    });
    const lastCategory = await prisma.category.findFirst({
      orderBy: { sortOrder: "desc" },
    });
    return prisma.category.create({
      data: {
        name,
        accumulating,
        flexible,
        createdMonth: month,
        sortOrder: (lastCategory?.sortOrder ?? 0) + 1,
        budgetCategories: {
          create: {
            budgetId: budget.id,
            budgetedAmount,
          },
        },
      },
    });
  });
