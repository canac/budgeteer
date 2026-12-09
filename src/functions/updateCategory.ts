import { createServerFn } from "@tanstack/react-start";
import { boolean, minLength, object, optional, pipe, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  categoryId: string(),
  name: optional(pipe(string(), minLength(1))),
  accumulating: optional(boolean()),
  flexible: optional(boolean()),
});

export const updateCategory = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { categoryId, ...fields } }) => {
    await getPrisma().category.update({
      where: { id: categoryId },
      data: fields,
    });
  });
