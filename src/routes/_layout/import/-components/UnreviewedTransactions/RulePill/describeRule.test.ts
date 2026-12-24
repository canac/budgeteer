import { describe, expect, it } from "vitest";
import type { RuleOutcome } from "~/lib/ruleLookup";
import { describeRule } from "./describeRule.ts";

describe("describeRule", () => {
  const groceries = { id: "groceries", name: "Groceries" };
  const snacks = { id: "snacks", name: "Snacks" };

  const amountRule = (outcome: RuleOutcome) =>
    describeRule({
      scope: "amount",
      externalVendor: "COSTCO WHSE",
      vendor: "Costco",
      rule: { id: "rule", amount: -2500, outcome },
    });

  it("describes a vendor rule by its bank vendor", () => {
    expect(
      describeRule({
        scope: "vendor",
        rule: {
          externalVendor: "COSTCO WHSE",
          vendorAlias: "Costco",
          vendorRule: { type: "categorize", splits: [{ category: groceries }] },
          amountRules: [],
        },
      }),
    ).toEqual({
      matches: "All transactions from COSTCO WHSE",
      result: "categorized as Groceries",
    });
  });

  it("describes the amount an amount rule matches", () => {
    expect(
      amountRule({ type: "categorize", splits: [{ category: groceries, amount: -2500 }] }),
    ).toEqual({
      matches: "$25.00 transactions from COSTCO WHSE",
      result: "categorized as Groceries",
    });
  });

  it("lists each category of a split", () => {
    expect(
      amountRule({
        type: "categorize",
        splits: [
          { category: groceries, amount: -2000 },
          { category: snacks, amount: -500 },
        ],
      }).result,
    ).toBe("categorized as Groceries $20.00 and Snacks $5.00");
  });

  it("describes a dismissing rule", () => {
    expect(amountRule({ type: "dismiss" }).result).toBe("dismissed");
  });
});
