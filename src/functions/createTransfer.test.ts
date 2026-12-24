import { createCategory } from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { createTransfer } from "./createTransfer.ts";

describe("createTransfer", () => {
  const prisma = getPrisma();

  let sourceCategoryId: string;
  let destinationCategoryId: string;
  beforeEach(async () => {
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    sourceCategoryId = source.id;
    destinationCategoryId = destination.id;
  });

  const transferData = () => ({
    amount: 5000,
    month: "2025-01",
    sourceCategoryId,
    destinationCategoryId,
  });

  it("moves the amount from the source to the destination in the month", async () => {
    const { id } = await createTransfer({ data: transferData() });

    const lines = await prisma.orm.public.MoveLine.where({ moveId: id })
      .orderBy(({ amount }) => amount.asc())
      .all();
    expect(lines).toMatchObject([
      { categoryId: sourceCategoryId, month: "2025-01", amount: -5000, destination: false },
      { categoryId: destinationCategoryId, month: "2025-01", amount: 5000, destination: true },
    ]);
  });

  it("stores the description", async () => {
    const { id } = await createTransfer({
      data: { ...transferData(), description: "Cover overspending" },
    });

    const move = await prisma.orm.public.Move.where({ id }).firstOrThrow();
    expect(move).toMatchObject({ leftoversMonth: null, description: "Cover overspending" });
  });

  it("leaves the description null when omitted", async () => {
    const { id } = await createTransfer({ data: transferData() });

    const move = await prisma.orm.public.Move.where({ id }).firstOrThrow();
    expect(move.description).toBeNull();
  });

  it("rejects moving money into the source", async () => {
    await expect(() =>
      createTransfer({ data: { ...transferData(), destinationCategoryId: sourceCategoryId } }),
    ).rejects.toThrow("needs one source, a positive amount and two different categories");
  });
});
