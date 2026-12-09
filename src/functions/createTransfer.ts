import { createServerFn } from "@tanstack/react-start";
import { gtValue, nullish, object, pipe, regex, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { pennies, validate } from "~/lib/schemas";

const transferSchema = object({
  amount: pipe(pennies(), gtValue(0)),
  date: pipe(string(), regex(/^\d{4}-\d{2}-\d{2}$/)),
  sourceCategoryId: string(),
  destinationCategoryId: string(),
  description: nullish(string()),
});

export const createTransfer = createServerFn({ method: "POST" })
  .validator(validate(transferSchema))
  .middleware([requireAuth])
  .handler(
    async ({ data: { amount, date, sourceCategoryId, destinationCategoryId, description } }) => {
      const transaction = await getPrisma().transaction.create({
        data: {
          type: "TRANSFER",
          amount: 0,
          date,
          vendor: "Transfer",
          description,
          transactionCategories: {
            create: [
              {
                categoryId: sourceCategoryId,
                amount: -amount,
              },
              {
                categoryId: destinationCategoryId,
                amount,
              },
            ],
          },
          transfer: {
            create: {
              amount,
              sourceCategoryId,
              destinationCategoryId,
            },
          },
        },
      });
      return transaction;
    },
  );
