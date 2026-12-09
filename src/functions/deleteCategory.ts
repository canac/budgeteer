import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { monthString, validate } from "~/lib/schemas";
import { ensureValid, validateCategoryDeletion } from "~/lib/validation";

const inputSchema = object({
  categoryId: string(),
  month: monthString(),
});

export const deleteCategory = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { categoryId, month } }) => {
    ensureValid(await validateCategoryDeletion(categoryId, month));

    await getPrisma().$transaction(async (tx) => {
      await tx.category.update({
        where: { id: categoryId },
        data: { deletedMonth: month },
      });
      await tx.budgetCategory.deleteMany({
        where: {
          categoryId,
          budget: {
            month: { gte: month },
          },
        },
      });
    });
  });
