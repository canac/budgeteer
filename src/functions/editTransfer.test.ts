import { createCategory, createMove } from "test/mocks.ts";
import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { editTransfer } from "./editTransfer.ts";

describe("editTransfer", () => {
  const prisma = getPrisma();

  let moveId: string;
  let sourceCategoryId: string;
  let destinationCategoryId: string;
  beforeEach(async () => {
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    sourceCategoryId = source.id;
    destinationCategoryId = destination.id;

    const move = await createMove({
      description: "Original",
      lines: (line) =>
        line.create([
          { categoryId: sourceCategoryId, month: "2025-01", amount: -5000 },
          { categoryId: destinationCategoryId, month: "2025-01", amount: 5000, destination: true },
        ]),
    });
    moveId = move.id;
  });

  const description = async () =>
    (await prisma.orm.public.Move.where({ id: moveId }).firstOrThrow()).description;

  it("updates the source and destination amounts", async () => {
    await editTransfer({ data: { id: moveId, amount: 7500 } });

    const lines = await prisma.orm.public.MoveLine.where({ moveId })
      .orderBy(({ amount }) => amount.asc())
      .all();
    expect(lines).toMatchObject([
      { categoryId: sourceCategoryId, month: "2025-01", amount: -7500, destination: false },
      { categoryId: destinationCategoryId, month: "2025-01", amount: 7500, destination: true },
    ]);
  });

  it("updates the description", async () => {
    await editTransfer({
      data: { id: moveId, amount: 5000, description: "Cover overspending" },
    });

    expect(await description()).toBe("Cover overspending");
  });

  it("clears the description when passed null", async () => {
    await editTransfer({ data: { id: moveId, amount: 5000, description: null } });

    expect(await description()).toBeNull();
  });

  it("leaves the description unchanged when omitted", async () => {
    await editTransfer({ data: { id: moveId, amount: 7500 } });

    expect(await description()).toBe("Original");
  });

  it("rejects an unknown transfer", async () => {
    await expect(editTransfer({ data: { id: "missing", amount: 5000 } })).rejects.toThrow(
      "Expected at least one row",
    );
  });

  it("rejects other kinds of moves", async () => {
    await prisma.orm.public.Move.where({ id: moveId }).updateFirst({ leftoversMonth: "2025-01" });

    await expect(() => editTransfer({ data: { id: moveId, amount: 7500 } })).rejects.toThrow(
      "Only transfers may be edited",
    );
  });
});
