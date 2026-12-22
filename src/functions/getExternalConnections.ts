import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getExternalConnections = createServerFn().handler(() =>
  getPrisma().externalConnection.findMany({
    orderBy: { institution: "asc" },
    select: { id: true, institution: true, loginRequired: true },
  }),
);
