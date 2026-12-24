import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, object, pipe, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: pipe(string(), minLength(1)),
  archived: boolean(),
});

export const setExternalAccountArchived = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(({ data: { id, archived } }) =>
    orThrow(
      getPrisma()
        .orm.public.ExternalAccount.where({ id })
        .updateFirst(archived ? { archived, enabled: false } : { archived }),
    ),
  );
