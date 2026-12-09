import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, object, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: pipe(string(), minLength(1)),
  enabled: boolean(),
});

export const setExternalAccountEnabled = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { id, enabled } }) => {
    return getPrisma().$transaction(async (tx) => {
      const account = await tx.externalAccount.update({ where: { id }, data: { enabled } });
      if (enabled) {
        // Reset the connection cursor so the next import re-fetches full history
        await tx.externalConnection.update({
          where: { id: account.connectionId },
          data: { cursor: null },
        });
      }
      return account;
    });
  });
