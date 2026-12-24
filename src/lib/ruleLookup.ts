import { getPrisma } from "~/lib/prisma";

interface RuleCategory {
  id: string;
  name: string;
}

export interface StoredSplit {
  category: RuleCategory;
  amount: number;
}

/** What a rule does to the transactions it matches */
export type RuleOutcome<Split = StoredSplit> =
  | { type: "dismiss" }
  | { type: "categorize"; splits: Split[] };

export interface AmountRule {
  id: string;
  amount: number;
  outcome: RuleOutcome;
}

/** All rules associated with a vendor */
export interface VendorRules {
  externalVendor: string;
  vendorAlias: string | null;
  vendorRule: RuleOutcome<{ category: RuleCategory }> | null;
  amountRules: AmountRule[];
}

/** A single rule to show or edit */
export type RuleDraft =
  | { scope: "vendor"; rule: VendorRules }
  | { scope: "amount"; externalVendor: string; vendor: string; rule: AmountRule };

function toOutcome<Split>(splits: Split[]): RuleOutcome<Split> {
  // No splits dismisses
  return splits.length > 0 ? { type: "categorize", splits } : { type: "dismiss" };
}

/** Stored rules keyed by bank vendor, for `externalVendors` or for every vendor when omitted */
export async function loadRules(externalVendors?: string[]): Promise<Map<string, VendorRules>> {
  const prisma = getPrisma();
  const [aliases, vendorRules, amountRules] = await Promise.all([
    prisma.orm.public.VendorAlias.with(
      (query) =>
        externalVendors && query.where(({ externalVendor }) => externalVendor.in(externalVendors)),
    ).all(),
    prisma.orm.public.VendorRule.with(
      (query) =>
        externalVendors && query.where(({ externalVendor }) => externalVendor.in(externalVendors)),
    )
      .include("category", (category) => category.select("id", "name"))
      .all(),
    prisma.orm.public.AmountRule.with(
      (query) =>
        externalVendors && query.where(({ externalVendor }) => externalVendor.in(externalVendors)),
    )
      .select("id", "externalVendor", "amount")
      .include("splits", (splits) =>
        splits
          .select("amount")
          .include("category")
          .orderBy(({ category }) => category.name.asc()),
      )
      .orderBy(({ amount }) => amount.asc())
      .all(),
  ]);

  const rules = new Map<string, VendorRules>();
  const getVendor = (externalVendor: string) =>
    rules.getOrInsertComputed(externalVendor, () => ({
      externalVendor,
      vendorAlias: null,
      vendorRule: null,
      amountRules: [],
    }));

  for (const { externalVendor, vendor } of aliases) {
    getVendor(externalVendor).vendorAlias = vendor;
  }
  for (const { externalVendor, category } of vendorRules) {
    getVendor(externalVendor).vendorRule = toOutcome(category ? [{ category }] : []);
  }
  for (const { id, externalVendor, amount, splits } of amountRules) {
    const outcome = toOutcome(
      splits.map((split) => ({
        amount: split.amount,
        category: { id: split.category.id, name: split.category.name },
      })),
    );
    getVendor(externalVendor).amountRules.push({ id, amount, outcome });
  }
  return rules;
}
