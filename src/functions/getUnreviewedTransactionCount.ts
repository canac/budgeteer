import { createServerFn } from "@tanstack/react-start";
import { getPrisma } from "~/lib/prisma";

export const getUnreviewedTransactionCount = createServerFn().handler(() =>
  getPrisma().externalTransaction.count({
    where: {
      // Transactions awaiting review or accepted ones flagged as changed at the bank
      OR: [
        { reviewed: false, removedAt: null },
        { changedAt: { not: null }, transaction: { isNot: null } },
      ],
    },
  }),
);
