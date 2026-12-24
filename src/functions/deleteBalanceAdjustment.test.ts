import { connect, createBalanceAdjustment, createCategory } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { deleteBalanceAdjustment } from "./deleteBalanceAdjustment.ts";

describe("deleteBalanceAdjustment", () => {
  it("deletes the adjustment", async () => {
    const category = await createCategory({ accumulating: true });
    const { id } = await createBalanceAdjustment({
      category: connect(category.id),
    });

    await deleteBalanceAdjustment({ data: { id } });

    expect(await getPrisma().orm.public.BalanceAdjustment.all()).toHaveLength(0);
  });
});
