import { createServerFn } from "@tanstack/react-start";
import { gtValue, nullish, object, pipe, string } from "valibot";
import { updateMove } from "~/lib/moves";
import { getPrisma } from "~/lib/prisma";
import { pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  id: string(),
  amount: pipe(pennies(), gtValue(0)),
  description: nullish(string()),
});

export const editTransfer = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { id, amount, description } }) => {
    const prisma = getPrisma();
    const move = await prisma.move.findUniqueOrThrow({ where: { id }, include: { lines: true } });
    if (move.leftoversMonth) {
      throw new Error("Only transfers may be edited");
    }

    return updateMove(prisma, move, {
      description,
      lines: move.lines.map(({ categoryId, month, destination }) => ({
        categoryId,
        month,
        destination,
        amount: destination ? amount : -amount,
      })),
    });
  });
