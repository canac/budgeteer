import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({ connectionId: string() });

export const markConnectionReconnected = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { connectionId } }) => {
    await getPrisma().externalConnection.update({
      where: { id: connectionId },
      data: { loginRequired: false },
    });
  });
