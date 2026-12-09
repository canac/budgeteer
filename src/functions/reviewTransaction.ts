import { createServerFn } from "@tanstack/react-start";
import {
  array,
  boolean,
  literal,
  minLength,
  object,
  optional,
  pipe,
  string,
  variant,
} from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import { ruleScopeSchema, saveRule } from "~/lib/saveRule";
import { pennies, validate } from "~/lib/schemas";

const inputSchema = object({
  id: string(),
  ruleScope: optional(ruleScopeSchema, "none"),
  decision: variant("type", [
    object({
      type: literal("accept"),
      vendor: pipe(string(), minLength(1)),
      description: optional(string()),
      updateAlias: boolean(),
      splits: pipe(array(object({ categoryId: string(), amount: pennies() })), minLength(1)),
    }),
    object({
      type: literal("dismiss"),
      vendorAlias: optional(pipe(string(), minLength(1))),
    }),
  ]),
});

export const reviewTransaction = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data: { id, ruleScope, decision } }) => {
    const prisma = getPrisma();
    const externalTransaction = await prisma.externalTransaction.findUniqueOrThrow({
      where: { id },
    });
    const accept = decision.type === "accept" ? decision : null;

    if (
      accept &&
      accept.splits.reduce((sum, split) => sum + split.amount, 0) !== externalTransaction.amount
    ) {
      throw new Error("This transaction changed at the bank");
    }

    return prisma.$transaction(async (tx) => {
      await saveRule({
        tx,
        externalTransaction,
        newVendorAlias:
          decision.type === "dismiss"
            ? (decision.vendorAlias ?? null)
            : decision.updateAlias
              ? decision.vendor
              : null,
        scope: ruleScope,
        splits: accept?.splits ?? [],
      });

      const [transaction] = await Promise.all([
        accept &&
          tx.transaction.create({
            data: {
              type: "TRANSACTION",
              amount: externalTransaction.amount,
              date: externalTransaction.date,
              vendor: accept.vendor,
              description: accept.description,
              externalId: externalTransaction.id,
              transactionCategories: { create: accept.splits },
            },
          }),
        tx.externalTransaction.update({
          where: { id },
          data: { reviewed: true },
        }),
      ]);
      return transaction;
    });
  });
