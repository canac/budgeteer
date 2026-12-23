import { describe, expect, it } from "vitest";
import { assertMoveShape, type MoveLineInput } from "./moves";

const source = (categoryId: string, amount: number, month = "2025-03"): MoveLineInput => ({
  categoryId,
  month,
  amount,
});
const destination = (categoryId: string, amount: number, month = "2025-03"): MoveLineInput => ({
  categoryId,
  month,
  amount,
  destination: true,
});

describe("assertMoveShape", () => {
  it.each<[string | null, MoveLineInput[]]>([
    [null, [source("a", -500), destination("b", 500)]],
    ["2025-03", [source("a", -500), source("b", 200), destination("fund", 300)]],
    ["2025-03", [source("a", -500), source("b", 500), destination("fund", 0)]],
    ["2025-03", [source("a", -500), source("r", -100), destination("r", 600, "2025-04")]],
  ])("accepts valid lines for leftovers month %s", (leftoversMonth, lines) => {
    expect(() => assertMoveShape(leftoversMonth, lines)).not.toThrow();
  });

  it.each<[string | null, MoveLineInput[], string]>([
    [null, [source("a", -500), source("b", 500)], "exactly one destination"],
    [
      null,
      [source("a", -500), destination("b", 500), destination("c", 0)],
      "exactly one destination",
    ],
    [null, [source("a", -500), destination("b", 400)], "sum to zero"],
    [null, [source("a", 500), destination("b", -500)], "positive amount"],
    [null, [source("a", -500), destination("a", 500)], "two different categories"],
    [null, [source("a", -200), source("c", -300), destination("b", 500)], "one source"],
    [null, [source("a", -500), destination("b", 500, "2025-04")], "count toward 2025-03"],
    ["2025-03", [destination("fund", 0)], "source lines"],
    [
      "2025-03",
      [source("a", -100), source("b", -100, "2025-02"), destination("fund", 200)],
      "share one month",
    ],
    ["2025-03", [source("a", -500), destination("r", 500, "2025-05")], "toward 2025-03 or 2025-04"],
    ["2025-02", [source("a", -500), destination("r", 500)], "sources must count toward 2025-02"],
  ])("rejects bad lines for leftovers month %s", (leftoversMonth, lines, message) => {
    expect(() => assertMoveShape(leftoversMonth, lines)).toThrow(message);
  });
});
