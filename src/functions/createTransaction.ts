import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "~/lib/authMiddleware";
import { pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";
import { transactionSchema } from "~/lib/transactionSchema";
import { ensureValid, validateTransactionDate } from "~/lib/validation";

export const createTransaction = createServerFn({ method: "POST" })
  .validator(validate(transactionSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { categories, ...attributes } }) => {
    ensureValid(await validateTransactionDate(attributes.date, pluck(categories, "categoryId")));

    return getPrisma().transaction.create({
      data: {
        ...attributes,
        transactionCategories: {
          create: categories.map(({ categoryId, amount }) => ({
            categoryId,
            amount,
          })),
        },
      },
    });
  });
