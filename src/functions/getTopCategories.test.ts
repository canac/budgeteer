import { addMonths } from "date-fns";
import {
  createBalanceAdjustment,
  createCategory,
  createMove,
  createTransaction,
} from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { range } from "~/lib/collections.ts";
import { toISODateString, toISOMonthString } from "~/lib/iso.ts";
import { getTopCategories } from "./getTopCategories.ts";

describe("getTopCategories", () => {
  const date = toISODateString(new Date());
  const month = toISOMonthString(new Date());

  it("counts transaction splits and transfer lines, but not leftovers or adjustments", async () => {
    const [spent, source, destination, rolled, fund, adjusted] = await Promise.all([
      createCategory(),
      createCategory(),
      createCategory(),
      createCategory(),
      createCategory(),
      createCategory(),
    ]);
    await Promise.all([
      createTransaction({
        date,
        transactionCategories: { create: { amount: -100, categoryId: spent.id } },
      }),
      createMove({
        lines: {
          create: [
            { categoryId: source.id, month, amount: -100 },
            { categoryId: destination.id, month, amount: 100, destination: true },
          ],
        },
      }),
      ...range(3).map((index) => {
        const leftoversMonth = toISOMonthString(addMonths(new Date(), index));
        return createMove({
          leftoversMonth,
          lines: {
            create: [
              { categoryId: rolled.id, month: leftoversMonth, amount: -100 },
              { categoryId: fund.id, month: leftoversMonth, amount: 100, destination: true },
            ],
          },
        });
      }),
      createBalanceAdjustment({ category: { connect: { id: adjusted.id } }, month }),
    ]);

    expect((await getTopCategories()).toSorted()).toEqual(
      [spent.id, source.id, destination.id].toSorted(),
    );
  });
});
