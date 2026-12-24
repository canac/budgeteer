import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({ id: string() });

export const restoreTransaction = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { id } }) => {
    await orThrow(
      getPrisma()
        .orm.public.ExternalTransaction.where({ id })
        .where(({ transaction }) => transaction.none())
        .updateFirst({ reviewed: false }),
    );
  });
