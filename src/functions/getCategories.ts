import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getCategories = createServerFn().handler(() =>
  getPrisma()
    .orm.public.Category.orderBy((category) => category.sortOrder.asc())
    .all()
    .toArray(),
);
