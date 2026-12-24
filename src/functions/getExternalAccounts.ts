import { partition } from "@std/collections";
import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getExternalAccounts = createServerFn().handler(async () => {
  const accounts = await getPrisma()
    .orm.public.ExternalAccount.orderBy([
      (account) => account.institution.asc(),
      (account) => account.name.asc(),
    ])
    .all();
  // Prisma can't order by a boolean
  const [archived, active] = partition(accounts, (account) => account.archived);
  return [...active, ...archived];
});
