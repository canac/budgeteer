import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { PlaidClient } from "~/lib/plaid/client";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  connectionId: string(),
});

export const createUpdateLinkToken = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { connectionId } }) => {
    const connection = await getPrisma().externalConnection.findUniqueOrThrow({
      where: { id: connectionId },
    });
    return new PlaidClient().createLinkToken(connection.accessToken);
  });
