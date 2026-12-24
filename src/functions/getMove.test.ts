import { createCategory, createMove } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getMove } from "./getMove.ts";

describe("getMove", () => {
  it.each([
    { leftoversMonth: null, hasSource: true },
    { leftoversMonth: "2025-01", hasSource: false },
  ])("returns a source only for transfers: $leftoversMonth", async (options) => {
    const { leftoversMonth, hasSource } = options;
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    const { id } = await createMove({
      leftoversMonth,
      lines: (line) =>
        line.create([
          { categoryId: source.id, month: "2025-01", amount: -500 },
          { categoryId: destination.id, month: "2025-01", amount: 500, destination: true },
        ]),
    });

    expect(await getMove({ data: { id } })).toMatchObject({
      amount: 500,
      sourceCategoryId: hasSource ? source.id : null,
      destinationCategoryId: destination.id,
    });
  });
});
