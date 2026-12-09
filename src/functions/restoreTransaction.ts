import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({ id: string() });

export const restoreTransaction = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { id } }) => {
    await getPrisma().externalTransaction.update({
      where: { id, transaction: null },
      data: { reviewed: false },
    });
  });
