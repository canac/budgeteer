import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getCategories = createServerFn().handler(() =>
  getPrisma()
    .orm.public.Category.where({ deletedMonth: null })
    .orderBy((category) => category.sortOrder.asc())
    .all()
    .toArray(),
);
