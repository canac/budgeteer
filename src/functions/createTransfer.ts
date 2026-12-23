import { createServerFn } from "@tanstack/react-start";
import { gtValue, nullish, object, pipe, string } from "valibot";
import { createMove } from "~/lib/moves";
import { getPrisma } from "~/lib/prisma";
import { monthString, pennies, validate } from "~/lib/schemas";

const transferSchema = object({
  amount: pipe(pennies(), gtValue(0)),
  month: monthString(),
  sourceCategoryId: string(),
  destinationCategoryId: string(),
  description: nullish(string()),
});

export const createTransfer = createServerFn({ method: "POST" })
  .validator(validate(transferSchema))
  .handler(({ data: { amount, month, sourceCategoryId, destinationCategoryId, description } }) =>
    createMove(getPrisma(), {
      leftoversMonth: null,
      description,
      lines: [
        { categoryId: sourceCategoryId, month, amount: -amount },
        { categoryId: destinationCategoryId, month, amount, destination: true },
      ],
    }),
  );
