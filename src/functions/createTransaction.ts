import { createServerFn } from "@tanstack/react-start";
import { pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";
import { transactionSchema } from "~/lib/transactionSchema";
import { ensureValid, validateTransactionDate } from "~/lib/validation";

export const createTransaction = createServerFn({ method: "POST" })
  .validator(validate(transactionSchema))
  .handler(async ({ data: { categories, ...attributes } }) => {
    ensureValid(await validateTransactionDate(attributes.date, pluck(categories, "categoryId")));

    return getPrisma().orm.public.Transaction.create({
      ...attributes,
      transactionCategories: (split) =>
        split.create(categories.map(({ categoryId, amount }) => ({ categoryId, amount }))),
    });
  });
