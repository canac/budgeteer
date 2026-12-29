import { describe, expect, it } from "vitest";
import { countChecklistItems } from "./checklist";

describe("countChecklistItems", () => {
  const settled = { month: "2025-03", leftovers: 0, settled: true };
  const unsettled = { month: "2025-04", leftovers: 100, settled: false };

  it("is zero when everything is settled and reviewed", () => {
    expect(countChecklistItems({ pastMonths: [settled], unreviewedCount: 0 })).toBe(0);
  });

  it("counts each unsettled month", () => {
    const pastMonths = [settled, unsettled, { ...unsettled, month: "2025-05" }];

    expect(countChecklistItems({ pastMonths, unreviewedCount: 0 })).toBe(2);
  });

  it("counts all unreviewed transactions as one item", () => {
    expect(countChecklistItems({ pastMonths: [unsettled], unreviewedCount: 12 })).toBe(2);
  });
});
