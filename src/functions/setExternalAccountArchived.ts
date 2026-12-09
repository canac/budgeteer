import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, object, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: pipe(string(), minLength(1)),
  archived: boolean(),
});

export const setExternalAccountArchived = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(({ data: { id, archived } }) =>
    getPrisma().externalAccount.update({
      where: { id },
      data: archived ? { archived, enabled: false } : { archived },
    }),
  );
