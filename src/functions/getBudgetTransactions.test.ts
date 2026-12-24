import {
  connect,
  createBalanceAdjustment,
  createCategory,
  createMove,
  createTransaction,
} from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getBudgetTransactions } from "./getBudgetTransactions.ts";

describe("getBudgetTransactions", () => {
  it("lists leftovers in both months they touch, newest first", async () => {
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    const [leftovers] = await Promise.all([
      createMove({
        leftoversMonth: "2025-03",
        lines: (line) =>
          line.create([
            { categoryId: source.id, month: "2025-03", amount: -400 },
            { categoryId: destination.id, month: "2025-04", amount: 400, destination: true },
          ]),
      }),
      createTransaction({ vendor: "March", date: "2025-03-10" }),
      createTransaction({ vendor: "April", date: "2025-04-10" }),
    ]);

    const [march, april] = await Promise.all([
      getBudgetTransactions({ data: { month: "2025-03" } }),
      getBudgetTransactions({ data: { month: "2025-04" } }),
    ]);

    const leftoversRow = {
      kind: "move",
      id: leftovers.id,
      amount: 400,
      source: null,
      destination: { id: destination.id, month: "2025-04" },
    };
    expect(march).toMatchObject([
      { ...leftoversRow, date: "2025-03-31" },
      { kind: "transaction", vendor: "March" },
    ]);
    expect(april).toMatchObject([
      { kind: "transaction", vendor: "April" },
      { ...leftoversRow, date: "2025-04-01" },
    ]);
  });

  it("leaves out balance adjustments", async () => {
    const fund = await createCategory({ accumulating: true });
    await createBalanceAdjustment({
      category: connect(fund.id),
      month: "2025-03",
    });

    expect(await getBudgetTransactions({ data: { month: "2025-03" } })).toEqual([]);
  });
});
