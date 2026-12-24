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
import { orThrow } from "~/lib/orThrow";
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
  .handler(async ({ data: { id, ruleScope, decision } }) => {
    const prisma = getPrisma();
    const externalTransaction = await prisma.orm.public.ExternalTransaction.where({
      id,
    }).firstOrThrow();
    const accept = decision.type === "accept" ? decision : null;

    if (
      accept &&
      accept.splits.reduce((sum, split) => sum + split.amount, 0) !== externalTransaction.amount
    ) {
      throw new Error("This transaction changed at the bank");
    }

    return prisma.transaction(async (tx) => {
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

      await orThrow(
        tx.orm.public.ExternalTransaction.where({ id }).updateFirst({ reviewed: true }),
      );
      return (
        accept &&
        tx.orm.public.Transaction.create({
          amount: externalTransaction.amount,
          date: externalTransaction.date,
          vendor: accept.vendor,
          description: accept.description,
          externalId: externalTransaction.id,
          transactionCategories: (split) => split.create(accept.splits),
        })
      );
    });
  });
