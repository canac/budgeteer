import { createServerFn } from "@tanstack/react-start";
import { array, literal, minLength, nullable, pipe, strictObject, string, variant } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { getPrisma } from "~/lib/prisma";
import {
  assertRuleSplits,
  writeAlias,
  writeAmountRuleSplits,
  writeVendorRule,
} from "~/lib/saveRule";
import { pennies, validate } from "~/lib/schemas";

const vendorOutcomeSchema = variant("type", [
  strictObject({ type: literal("none") }),
  strictObject({ type: literal("categorize"), categoryId: string() }),
  strictObject({ type: literal("dismiss") }),
]);

const amountOutcomeSchema = variant("type", [
  strictObject({
    type: literal("categorize"),
    splits: pipe(array(strictObject({ categoryId: string(), amount: pennies() })), minLength(1)),
  }),
  strictObject({ type: literal("dismiss") }),
]);

const inputSchema = variant("scope", [
  strictObject({
    scope: literal("vendor"),
    externalVendor: string(),
    vendor: nullable(pipe(string(), minLength(1))),
    outcome: vendorOutcomeSchema,
  }),
  strictObject({
    scope: literal("amount"),
    id: string(),
    outcome: amountOutcomeSchema,
  }),
]);

export const updateRule = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data }) => {
    const prisma = getPrisma();
    if (data.scope === "vendor") {
      const { externalVendor, outcome } = data;
      await prisma.$transaction(async (tx) => {
        await writeAlias(tx, externalVendor, data.vendor);
        if (outcome.type === "none") {
          await tx.vendorRule.deleteMany({ where: { externalVendor } });
        } else {
          await writeVendorRule(
            tx,
            externalVendor,
            outcome.type === "categorize" ? outcome.categoryId : null,
          );
        }
      });
      return;
    }

    const { id, outcome } = data;
    const splits = outcome.type === "categorize" ? outcome.splits : [];
    const amountRule = await prisma.amountRule.findUniqueOrThrow({ where: { id } });
    assertRuleSplits(splits, amountRule.amount);
    await prisma.$transaction((tx) => writeAmountRuleSplits(tx, id, splits));
  });
