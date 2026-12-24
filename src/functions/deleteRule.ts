import { createServerFn } from "@tanstack/react-start";
import { literal, strictObject, string, variant } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = variant("scope", [
  strictObject({ scope: literal("vendor"), externalVendor: string() }),
  strictObject({ scope: literal("amount"), id: string() }),
]);

export const deleteRule = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data }) => {
    const prisma = getPrisma();
    if (data.scope === "amount") {
      await orThrow(prisma.orm.public.AmountRule.where({ id: data.id }).deleteFirst());
      return;
    }

    const where = { externalVendor: data.externalVendor };
    await prisma.transaction(async (tx) => {
      await tx.orm.public.AmountRule.where(where).deleteAll();
      await tx.orm.public.VendorRule.where(where).deleteAll();
      await tx.orm.public.VendorAlias.where(where).deleteAll();
    });
  });
