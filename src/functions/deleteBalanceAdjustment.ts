import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: string(),
});

export const deleteBalanceAdjustment = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { id } }) => {
    await getPrisma().balanceAdjustment.delete({ where: { id } });
  });
