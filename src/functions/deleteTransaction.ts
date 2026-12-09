import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  transactionId: string(),
});

export const deleteTransaction = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { transactionId } }) => {
    await getPrisma().$transaction(async (tx) => {
      const { externalId } = await tx.transaction.delete({
        where: { id: transactionId },
      });

      if (externalId) {
        await tx.externalTransaction.update({
          where: { id: externalId },
          data: { reviewed: false },
        });
      }
    });
  });
