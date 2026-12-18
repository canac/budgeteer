import { describe, expect, it } from "vitest";
import { sortByAmount } from "./transactionSort.ts";

describe("sortByAmount", () => {
  it("orders by absolute amount, largest first", () => {
    const items = [{ amount: -50 }, { amount: 200 }, { amount: -300 }, { amount: 10 }];

    expect(sortByAmount(items, (item) => item.amount)).toEqual([
      { amount: -300 },
      { amount: 200 },
      { amount: -50 },
      { amount: 10 },
    ]);
  });

  it("keeps the incoming order for equal amounts", () => {
    const items = [
      { id: "first", amount: -100 },
      { id: "second", amount: 100 },
      { id: "third", amount: -100 },
    ];

    expect(sortByAmount(items, (item) => item.amount)).toEqual(items);
  });

  it("does not mutate the input", () => {
    const items = [{ amount: 1 }, { amount: 2 }];

    sortByAmount(items, (item) => item.amount);
    expect(items).toEqual([{ amount: 1 }, { amount: 2 }]);
  });
});
