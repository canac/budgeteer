import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  id: string(),
});

export const getMove = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { id } }) => {
    const move = await getPrisma().move.findUnique({ where: { id }, include: { lines: true } });
    const destination = move?.lines.find((line) => line.destination);
    if (!move || !destination) {
      throw notFound();
    }

    return {
      id: move.id,
      description: move.description,
      amount: destination.amount,
      /** Null when the move takes a month's leftovers */
      sourceCategoryId: move.leftoversMonth
        ? null
        : (move.lines.find((line) => !line.destination)?.categoryId ?? null),
      destinationCategoryId: destination.categoryId,
    };
  });
