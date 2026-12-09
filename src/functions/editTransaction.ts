import { mapNotNullish } from "@std/collections";
import { createServerFn } from "@tanstack/react-start";
import { objectAsync, pipeAsync, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";
import { transactionEntries, transactionTotalCheck } from "~/lib/transactionSchema";
import { ensureValid, validateTransactionDate } from "~/lib/validation";

const inputSchema = pipeAsync(
  objectAsync({ ...transactionEntries, id: string() }),
  transactionTotalCheck(),
);

export const editTransaction = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { id, categories, ...attributes } }) => {
    const prisma = getPrisma();
    ensureValid(await validateTransactionDate(attributes.date, pluck(categories, "categoryId")));

    const existing = await prisma.transaction.findUniqueOrThrow({
      where: { id },
      include: { transactionCategories: true },
    });

    if (
      existing.externalId &&
      (existing.date !== attributes.date || existing.amount !== attributes.amount)
    ) {
      throw new Error("The date and amount of imported transactions are immutable");
    }

    const existingCategories = existing.transactionCategories;
    const existingCategoryIds = new Set(pluck(existingCategories, "categoryId"));
    const newCategories = new Map(categories.map((category) => [category.categoryId, category]));

    return prisma.transaction.update({
      where: { id },
      data: {
        ...attributes,
        transactionCategories: {
          create: mapNotNullish(categories, ({ categoryId, amount }) =>
            existingCategoryIds.has(categoryId) ? null : { categoryId, amount },
          ),
          update: mapNotNullish(existingCategories, (category) => {
            const newCategory = newCategories.get(category.categoryId);
            return (
              newCategory && {
                where: { id: category.id },
                data: { amount: newCategory.amount },
              }
            );
          }),
          delete: mapNotNullish(existingCategories, (category) =>
            newCategories.has(category.categoryId) ? null : { id: category.id },
          ),
        },
      },
    });
  });
