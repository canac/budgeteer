import { and, or } from "@prisma/orm-postgres/orm-client";
import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getUnreviewedTransactionCount = createServerFn().handler(async () => {
  // Transactions awaiting review or accepted ones flagged as changed at the bank
  const { total } = await getPrisma()
    .orm.public.ExternalTransaction.where(({ reviewed, removedAt, changedAt, transaction }) =>
      or(
        and(reviewed.eq(false), removedAt.isNull()),
        and(changedAt.isNotNull(), transaction.some()),
      ),
    )
    .aggregate((aggregate) => ({ total: aggregate.count() }));
  return total;
});
