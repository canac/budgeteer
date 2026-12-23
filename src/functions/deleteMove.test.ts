import { createCategory, createMove } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { deleteMove } from "./deleteMove.ts";

describe("deleteMove", () => {
  const prisma = getPrisma();

  it("deletes lines in both months", async () => {
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    const { id } = await createMove({
      leftoversMonth: "2025-03",
      lines: {
        create: [
          { categoryId: source.id, month: "2025-03", amount: -1000 },
          { categoryId: destination.id, month: "2025-04", amount: 1000, destination: true },
        ],
      },
    });

    await deleteMove({ data: { id } });

    expect(await prisma.move.count()).toBe(0);
    expect(await prisma.moveLine.count()).toBe(0);
  });
});
