import { or } from "@prisma/orm-postgres/orm-client";
import { createServerFn } from "@tanstack/react-start";
import { object, picklist, string } from "valibot";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";
import { monthString, validate } from "~/lib/schemas";

const inputSchema = object({
  month: monthString(),
  categoryId: string(),
  targetId: string(),
  direction: picklist(["before", "after"]),
});

export const reorderCategory = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data: { month, categoryId, targetId, direction } }) => {
    const prisma = getPrisma();
    const activeCategories = prisma.orm.public.Category.where(({ createdMonth }) =>
      createdMonth.lte(month),
    ).where(({ deletedMonth }) => or(deletedMonth.isNull(), deletedMonth.gt(month)));
    const target = await activeCategories.first({ id: targetId });
    if (!target) {
      throw new Error("Target category not found");
    }
    const neighbor = await activeCategories
      .orderBy(({ sortOrder }) => (direction === "before" ? sortOrder.desc() : sortOrder.asc()))
      .cursor({ sortOrder: target.sortOrder })
      .first();

    const newSortOrder =
      neighbor === null
        ? target.sortOrder + (direction === "before" ? -1 : 1)
        : (target.sortOrder + neighbor.sortOrder) / 2;
    await orThrow(
      prisma.orm.public.Category.where({ id: categoryId }).updateFirst({ sortOrder: newSortOrder }),
    );
  });
