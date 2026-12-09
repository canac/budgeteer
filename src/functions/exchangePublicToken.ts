import { createServerFn } from "@tanstack/react-start";
import { minLength, object, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { PlaidClient } from "~/lib/plaid/client";
import { refreshAccounts } from "~/lib/plaid/sync";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  publicToken: pipe(string(), minLength(1)),
  institution: pipe(string(), minLength(1)),
});

export const exchangePublicToken = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { publicToken, institution } }) => {
    const client = new PlaidClient();
    const { accessToken, itemId } = await client.exchangePublicToken(publicToken);

    const connection = await getPrisma().externalConnection.upsert({
      where: { id: itemId },
      create: { id: itemId, accessToken, institution },
      update: { accessToken, institution, loginRequired: false },
    });

    await refreshAccounts(client, { ...connection, accounts: [] });
  });
