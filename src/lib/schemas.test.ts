import { safeParse } from "valibot";
import { describe, expect, it } from "vitest";
import { dollars } from "./schemas.ts";

describe("dollars", () => {
  const schema = dollars();

  it("accepts a positive number", () => {
    expect(safeParse(schema, 43.5)).toMatchObject({ success: true, output: 43.5 });
  });

  it("accepts a decimal string with trailing zeros as a number", () => {
    expect(safeParse(schema, "43.50")).toMatchObject({ success: true, output: 43.5 });
    expect(safeParse(schema, "43.0")).toMatchObject({ success: true, output: 43 });
  });

  it("rejects an empty string", () => {
    expect(safeParse(schema, "").issues?.[0]?.message).toBe("Amount is required");
  });

  it("rejects zero", () => {
    expect(safeParse(schema, "0.00").issues?.[0]?.message).toBe("Amount must be greater than zero");
  });
});
