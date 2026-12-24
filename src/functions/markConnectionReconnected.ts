import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({ connectionId: string() });

export const markConnectionReconnected = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { connectionId } }) => {
    await orThrow(
      getPrisma()
        .orm.public.ExternalConnection.where({ id: connectionId })
        .updateFirst({ loginRequired: false }),
    );
  });
