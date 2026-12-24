import { mapNotNullish } from "@std/collections";
import { createServerFn } from "@tanstack/react-start";
import { objectAsync, pipeAsync, string } from "valibot";
import { pluck } from "~/lib/collections";
import { orThrow } from "~/lib/orThrow";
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
  .handler(async ({ data: { id, categories, ...attributes } }) => {
    const prisma = getPrisma();
    ensureValid(await validateTransactionDate(attributes.date, pluck(categories, "categoryId")));

    const existing = await prisma.orm.public.Transaction.where({ id })
      .include("transactionCategories")
      .firstOrThrow();

    if (
      existing.externalId &&
      (existing.date !== attributes.date || existing.amount !== attributes.amount)
    ) {
      throw new Error("The date and amount of imported transactions are immutable");
    }

    const existingCategories = existing.transactionCategories;
    const existingCategoryIds = new Set(pluck(existingCategories, "categoryId"));
    const newCategories = new Map(categories.map((category) => [category.categoryId, category]));

    const addedCategories = mapNotNullish(categories, ({ categoryId, amount }) =>
      existingCategoryIds.has(categoryId) ? null : { categoryId, amount },
    );

    return orThrow(
      prisma.orm.public.Transaction.where({ id }).updateFirst({
        ...attributes,
        transactionCategories: (split) => [
          ...existingCategories.map((category) => {
            const existingSplit = split.where({ id: category.id });
            const newCategory = newCategories.get(category.categoryId);
            return newCategory
              ? existingSplit.updateFirst({ amount: newCategory.amount })
              : existingSplit.deleteFirst();
          }),
          ...(addedCategories.length > 0 ? [split.create(addedCategories)] : []),
        ],
      }),
    );
  });
