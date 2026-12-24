import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, minValue, object, optional, pipe, string } from "valibot";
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
  .handler(async ({ data: { month, name, budgetedAmount, accumulating, flexible } }) => {
    const prisma = getPrisma();
    const budget = await prisma.orm.public.Budget.where({ month }).firstOrThrow();
    const lastCategory = await prisma.orm.public.Category.orderBy((category) =>
      category.sortOrder.desc(),
    ).first();
    return prisma.orm.public.Category.create({
      name,
      accumulating,
      flexible,
      createdMonth: month,
      sortOrder: (lastCategory?.sortOrder ?? 0) + 1,
      budgetCategories: (budgetCategory) =>
        budgetCategory.create({ budgetId: budget.id, budgetedAmount }),
    });
  });
