import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  transactionId: string(),
});

export const deleteTransaction = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { transactionId } }) => {
    await getPrisma().transaction(async (tx) => {
      const { externalId } = await orThrow(
        tx.orm.public.Transaction.where({ id: transactionId }).deleteFirst(),
      );

      if (externalId) {
        await orThrow(
          tx.orm.public.ExternalTransaction.where({ id: externalId }).updateFirst({
            reviewed: false,
          }),
        );
      }
    });
  });
