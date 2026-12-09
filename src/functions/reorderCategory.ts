import { createServerFn } from "@tanstack/react-start";
import { object, picklist, string } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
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
  .middleware([requireAuth])
  .handler(async ({ data: { month, categoryId, targetId, direction } }) => {
    const prisma = getPrisma();
    const [target, neighbor] = await prisma.category.findMany({
      cursor: { id: targetId },
      where: {
        createdMonth: { lte: month },
        OR: [{ deletedMonth: null }, { deletedMonth: { gt: month } }],
      },
      orderBy: { sortOrder: direction === "before" ? "desc" : "asc" },
      take: 2,
    });
    if (!target) {
      throw new Error("Target category not found");
    }

    const newSortOrder =
      typeof neighbor === "undefined"
        ? target.sortOrder + (direction === "before" ? -1 : 1)
        : (target.sortOrder + neighbor.sortOrder) / 2;
    await prisma.category.update({
      where: { id: categoryId },
      data: { sortOrder: newSortOrder },
    });
  });
