import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getExternalConnections = createServerFn().handler(() =>
  getPrisma()
    .orm.public.ExternalConnection.select("id", "institution", "loginRequired")
    .orderBy((connection) => connection.institution.asc())
    .all()
    .toArray(),
);
