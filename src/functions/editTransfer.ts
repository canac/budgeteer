import { createServerFn } from "@tanstack/react-start";
import { gtValue, nullish, object, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  id: string(),
  amount: pipe(pennies(), gtValue(0)),
  description: nullish(string()),
});

export const editTransfer = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { id, amount, description } }) => {
    const prisma = getPrisma();
    const { transactionId, sourceCategoryId, destinationCategoryId } =
      await prisma.transfer.findUniqueOrThrow({ where: { id } });
    if (!sourceCategoryId) {
      throw new Error("Leftovers transfers may not be edited");
    }

    return prisma.transfer.update({
      where: { id },
      data: {
        amount,
        transaction: {
          update: {
            description,
            transactionCategories: {
              update: [
                {
                  where: {
                    transactionId_categoryId: { transactionId, categoryId: sourceCategoryId },
                  },
                  data: { amount: -amount },
                },
                {
                  where: {
                    transactionId_categoryId: { transactionId, categoryId: destinationCategoryId },
                  },
                  data: { amount },
                },
              ],
            },
          },
        },
      },
    });
  });
