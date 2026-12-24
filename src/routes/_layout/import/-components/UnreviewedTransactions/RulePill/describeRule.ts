import type { RuleDraft } from "~/lib/ruleLookup";
import { formatSignedCurrency } from "~/lib/formatters";
import {
  type BadgeOutcome,
  ruleBadgeLabels,
} from "~/routes/_layout/import/-components/RuleBadges/ruleBadgeLabels";

const listFormatter = new Intl.ListFormat("en-US", { type: "conjunction" });

interface RuleDescription {
  /** Which transactions the rule matches */
  matches: string;
  /** What happens to them, worded to follow "are" */
  result: string;
}

export function describeRule(draft: RuleDraft): RuleDescription {
  const outcome: BadgeOutcome =
    draft.scope === "vendor" ? draft.rule.vendorRule : draft.rule.outcome;
  return {
    matches:
      draft.scope === "vendor"
        ? `All transactions from ${draft.rule.externalVendor}`
        : `${formatSignedCurrency(draft.rule.amount)} transactions from ${draft.externalVendor}`,
    result:
      outcome?.type === "categorize"
        ? `categorized as ${listFormatter.format(ruleBadgeLabels(outcome))}`
        : "dismissed",
  };
}
