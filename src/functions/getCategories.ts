import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getCategories = createServerFn().handler(() =>
  getPrisma().category.findMany({
    where: {
      deletedMonth: null,
    },
    orderBy: { sortOrder: "asc" },
  }),
);
