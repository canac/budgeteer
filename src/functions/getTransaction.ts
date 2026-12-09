import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: string(),
});

export const getTransaction = createServerFn()
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { id } }) => {
    const transaction = await getPrisma().transaction.findUnique({
      where: { id },
      include: {
        transactionCategories: {
          include: { category: true },
        },
        transfer: true,
      },
    });
    if (!transaction) {
      throw notFound();
    }

    return {
      ...transaction,
      transactionCategories: transaction.transactionCategories.map(({ amount, category }) => ({
        id: category.id,
        amount,
        name: category.name,
      })),
    };
  });
