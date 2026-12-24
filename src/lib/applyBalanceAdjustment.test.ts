import { createCategory } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { applyBalanceAdjustment } from "./applyBalanceAdjustment.ts";
import { pluck, range } from "./collections.ts";

describe("applyBalanceAdjustment", () => {
  const prisma = getPrisma();
  const month = new Date(2025, 0, 1);

  it("adds up concurrent adjustments", async () => {
    const { id: categoryId } = await createCategory({ accumulating: true });

    await Promise.all(range(8).map(() => applyBalanceAdjustment({ categoryId, month, amount: 5 })));

    const adjustments = await prisma.orm.public.BalanceAdjustment.all();
    expect(pluck(adjustments, "amount")).toEqual([40]);
  });

  it("survives concurrent adjustments that cancel out", async () => {
    const { id: categoryId } = await createCategory({ accumulating: true });

    await Promise.all(
      range(8).map((index) =>
        applyBalanceAdjustment({ categoryId, month, amount: index % 2 ? 5 : -5 }),
      ),
    );

    expect(await prisma.orm.public.BalanceAdjustment.all()).toHaveLength(0);
  });
});
