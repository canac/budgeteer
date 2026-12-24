import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, object, pipe, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: pipe(string(), minLength(1)),
  enabled: boolean(),
});

export const setExternalAccountEnabled = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { id, enabled } }) => {
    return getPrisma().transaction(async (tx) => {
      const account = await orThrow(
        tx.orm.public.ExternalAccount.where({ id }).updateFirst({ enabled }),
      );
      if (enabled) {
        // Reset the connection cursor so the next import re-fetches full history
        await orThrow(
          tx.orm.public.ExternalConnection.where({ id: account.connectionId }).updateFirst({
            cursor: null,
          }),
        );
      }
      return account;
    });
  });
