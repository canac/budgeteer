import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getExternalAccounts = createServerFn().handler(() =>
  getPrisma().externalAccount.findMany({
    orderBy: [{ archived: "asc" }, { institution: "asc" }, { name: "asc" }],
  }),
);
