import { createServerFn } from "@tanstack/react-start";
import { object, optional, picklist, string } from "valibot";
import type { Collections } from "~/lib/createPrisma";
import { cleanVendor } from "~/lib/cleanVendor";
import { find, pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { loadRules, type RuleDraft, type RuleOutcome, type VendorRules } from "~/lib/ruleLookup";
import { page, pageSize, validate } from "~/lib/schemas";

type Suggestion =
  | { vendorAlias: string | null; outcome: RuleOutcome; rule: RuleDraft }
  /** Suggests only the alias */
  | { vendorAlias: string; outcome: null; rule: null };

export function suggestRule(vendorRules: VendorRules, amount: number): Suggestion | null {
  const { externalVendor, vendorAlias, vendorRule, amountRules } = vendorRules;
  const amountRule = find(amountRules, "amount", amount);
  if (amountRule) {
    return {
      vendorAlias,
      outcome: amountRule.outcome,
      rule: {
        scope: "amount",
        externalVendor,
        vendor: vendorAlias ?? externalVendor,
        rule: amountRule,
      },
    };
  }

  if (vendorRule) {
    return {
      vendorAlias,
      outcome:
        vendorRule.type === "categorize"
          ? {
              type: "categorize",
              splits: vendorRule.splits.map(({ category }) => ({ category, amount })),
            }
          : vendorRule,
      rule: { scope: "vendor", rule: vendorRules },
    };
  }

  return vendorAlias ? { vendorAlias, outcome: null, rule: null } : null;
}

type View = "unreviewed" | "changed" | "dismissed";

type ExternalTransactions = Collections["ExternalTransaction"];

const viewFilters: Record<View, (transactions: ExternalTransactions) => ExternalTransactions> = {
  unreviewed: (transactions) => transactions.where({ reviewed: false, removedAt: null }),
  // Removed accepted transactions still appear under "changed"
  changed: (transactions) =>
    transactions
      .where(({ changedAt }) => changedAt.isNotNull())
      .where(({ transaction }) => transaction.some()),
  dismissed: (transactions) =>
    transactions
      .where({ reviewed: true, removedAt: null })
      .where(({ transaction }) => transaction.none()),
};

const inputSchema = object({
  page: page(),
  pageSize: pageSize(),
  view: optional(picklist(["unreviewed", "changed", "dismissed"]), "unreviewed"),
  accountId: optional(string()),
});

export const getUnreviewedTransactions = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { page, pageSize, view, accountId } }) => {
    const prisma = getPrisma();
    const inView = (filteredView: View) =>
      viewFilters[filteredView](prisma.orm.public.ExternalTransaction).with(
        (transactions) => accountId && transactions.where({ accountId }),
      );
    const count = async (countedView: View) => {
      const { total } = await inView(countedView).aggregate((aggregate) => ({
        total: aggregate.count(),
      }));
      return total;
    };
    const [transactions, unreviewed, changed, dismissed] = await Promise.all([
      inView(view)
        .orderBy([(transaction) => transaction.date.desc(), (transaction) => transaction.id.asc()])
        .include("account")
        .include("transaction", (transaction) =>
          transaction.include("transactionCategories", (splits) =>
            splits.orderBy(({ id }) => id.asc()),
          ),
        )
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .all(),
      count("unreviewed"),
      count("changed"),
      count("dismissed"),
    ]);
    const counts = { unreviewed, changed, dismissed };

    const cleaned = transactions.map((transaction) => ({
      ...transaction,
      vendor: cleanVendor(transaction.vendor),
    }));
    const rules = await loadRules(pluck(cleaned, "vendor"));
    return {
      transactions: cleaned.map((transaction) => {
        const vendorRules = rules.get(transaction.vendor);
        return {
          ...transaction,
          suggestion: vendorRules ? suggestRule(vendorRules, transaction.amount) : null,
        };
      }),
      total: counts[view],
      counts,
    };
  });

export type UnreviewedTransaction = Awaited<
  ReturnType<typeof getUnreviewedTransactions>
>["transactions"][number];
