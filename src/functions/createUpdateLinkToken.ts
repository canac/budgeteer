import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { PlaidClient } from "~/lib/plaid/client";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  connectionId: string(),
});

export const createUpdateLinkToken = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { connectionId } }) => {
    const connection = await getPrisma()
      .orm.public.ExternalConnection.where({ id: connectionId })
      .firstOrThrow();
    return new PlaidClient().createLinkToken(connection.accessToken);
  });
