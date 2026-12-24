import { or } from "@prisma/orm-postgres/orm-client";
import { getPrisma } from "~/lib/prisma";
import { syncConnection } from "./sync";

export async function importAllTransactions(): Promise<{ imported: number; failed: number }> {
  const connections = await getPrisma()
    .orm.public.ExternalConnection.where(({ accounts }) =>
      or(accounts.none(), accounts.some({ enabled: true })),
    )
    .include("accounts")
    .all();
  const results = await Promise.allSettled(
    connections.map((connection) => syncConnection(connection)),
  );
  const imported = results.reduce(
    (sum, result) => sum + (result.status === "fulfilled" ? result.value.imported : 0),
    0,
  );
  const failed = results.filter((result) => result.status === "rejected").length;
  return { imported, failed };
}
