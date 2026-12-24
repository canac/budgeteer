import { createCategory } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { pluck } from "~/lib/collections.ts";
import { getCategories } from "./getCategories.ts";

describe("getCategories", () => {
  it("returns active and deleted categories in order", async () => {
    const active = await createCategory({ sortOrder: 2 });
    const deleted = await createCategory({ sortOrder: 1, deletedMonth: "2026-01" });

    const categories = await getCategories();

    expect(pluck(categories, "id")).toEqual([deleted.id, active.id]);
  });
});
