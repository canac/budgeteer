import { picklist } from "valibot";
import type { PrismaQueries } from "~/lib/createPrisma";
import { cleanVendor } from "~/lib/cleanVendor";
import { pluck } from "~/lib/collections";

export const ruleScopeSchema = picklist(["none", "vendor", "amount"]);

export type RuleScope = "none" | "vendor" | "amount";

export interface RuleSplit {
  categoryId: string;
  amount: number;
}

export interface SaveRuleOptions {
  tx: PrismaQueries;
  externalTransaction: { vendor: string; amount: number };
  newVendorAlias: string | null;
  scope: RuleScope;
  /** No splits dismisses */
  splits: RuleSplit[];
}

export function assertRuleSplits(splits: RuleSplit[], amount: number) {
  if (splits.length === 0) {
    return;
  }
  if (new Set(pluck(splits, "categoryId")).size !== splits.length) {
    throw new Error("Rule splits must use distinct categories");
  }
  if (splits.some((split) => split.amount === 0 || split.amount * amount < 0)) {
    throw new Error("Rule splits must be non-zero and match the sign of the rule amount");
  }
  if (splits.reduce((sum, split) => sum + split.amount, 0) !== amount) {
    throw new Error("Rule splits must sum to the rule amount");
  }
}

export async function writeAlias(
  tx: PrismaQueries,
  externalVendor: string,
  vendor: string | null,
): Promise<void> {
  if (vendor && vendor !== externalVendor) {
    await tx.orm.public.VendorAlias.upsert({
      create: { externalVendor, vendor },
      update: { vendor },
    });
  } else {
    await tx.orm.public.VendorAlias.where({ externalVendor }).deleteAll();
  }
}

export async function writeVendorRule(
  tx: PrismaQueries,
  externalVendor: string,
  categoryId: string | null,
): Promise<void> {
  await tx.orm.public.VendorRule.upsert({
    create: { externalVendor, categoryId },
    update: { categoryId },
  });
}

export async function writeAmountRuleSplits(
  tx: PrismaQueries,
  amountRuleId: string,
  splits: RuleSplit[],
): Promise<void> {
  await tx.orm.public.AmountRuleSplit.where({ amountRuleId }).deleteAll();
  await tx.orm.public.AmountRuleSplit.createAll(
    splits.map(({ categoryId, amount }) => ({ amountRuleId, categoryId, amount })),
  );
}

export async function saveRule({
  tx,
  externalTransaction,
  newVendorAlias,
  scope: requestedScope,
  splits,
}: SaveRuleOptions): Promise<void> {
  // Rules that split transactions into multiple categories must be amount rules
  const scope = requestedScope === "vendor" && splits.length > 1 ? "amount" : requestedScope;
  if (scope === "amount") {
    assertRuleSplits(splits, externalTransaction.amount);
  }

  const externalVendor = cleanVendor(externalTransaction.vendor);

  if (newVendorAlias !== null) {
    await writeAlias(tx, externalVendor, newVendorAlias);
  }

  if (scope === "vendor") {
    await writeVendorRule(tx, externalVendor, splits[0]?.categoryId ?? null);
  }

  if (scope === "amount") {
    const { amount } = externalTransaction;
    const amountRule = await tx.orm.public.AmountRule.upsert({
      create: { externalVendor, amount },
      // Locks the row so concurrent saves can't mix their splits
      update: { updatedAt: new Date() },
      conflictOn: ["externalVendor", "amount"],
    });
    await writeAmountRuleSplits(tx, amountRule.id, splits);
  }
}
