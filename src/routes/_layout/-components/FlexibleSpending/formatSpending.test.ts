import { describe, expect, it } from "vitest";
import { formatRemaining, formatSpent } from "./formatSpending";

describe("formatSpent", () => {
  it("shows the spent and available amounts", () => {
    expect(formatSpent(2204, 5000)).toBe("$22.04 of $50.00");
  });

  it("keeps an available amount of zero", () => {
    expect(formatSpent(2204, 0)).toBe("$22.04 of $0.00");
  });

  it("leaves out a negative available amount", () => {
    expect(formatSpent(2204, -21425)).toBe("$22.04");
  });
});

describe("formatRemaining", () => {
  it("shows a positive amount as left", () => {
    expect(formatRemaining(5000)).toBe("$50.00 left");
  });

  it("shows zero as left", () => {
    expect(formatRemaining(0)).toBe("$0.00 left");
  });

  it("shows a negative amount as over, without the sign", () => {
    expect(formatRemaining(-23629)).toBe("$236.29 over");
  });
});
