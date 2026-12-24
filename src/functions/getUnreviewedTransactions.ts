import { createServerFn } from "@tanstack/react-start";
import { object, optional, picklist, string } from "valibot";
import type { Collections } from "~/lib/createPrisma";
import { cleanVendor } from "~/lib/cleanVendor";
import { find, pluck } from "~/lib/collections";
import { getPrisma } from "~/lib/prisma";
import { loadRules, type RuleOutcome, type VendorRules } from "~/lib/ruleLookup";
import { page, pageSize, validate } from "~/lib/schemas";

interface Suggestion {
  vendorAlias: string | null;
  /** null suggests only the alias */
  outcome: RuleOutcome | null;
  amountRule: boolean;
}

export function suggestRule(
  { vendorAlias, vendorRule, amountRules }: VendorRules,
  amount: number,
): Suggestion | null {
  const amountRule = find(amountRules, "amount", amount);
  if (amountRule) {
    return { vendorAlias, outcome: amountRule.outcome, amountRule: true };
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
      amountRule: false,
    };
  }

  return vendorAlias ? { vendorAlias, outcome: null, amountRule: false } : null;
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
