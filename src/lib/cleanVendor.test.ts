import { describe, expect, it } from "vitest";
import { cleanVendor } from "./cleanVendor.ts";

describe("cleanVendor", () => {
  it("drops a trailing word with 4+ digits", () => {
    expect(cleanVendor("Acme Hardware 12345")).toBe("Acme Hardware");
    expect(cleanVendor("Acme Hardware #9876")).toBe("Acme Hardware");
    expect(cleanVendor("Acme Hardware REF00042")).toBe("Acme Hardware");
  });

  it("drops a trailing masked account number", () => {
    expect(cleanVendor("Transfer to Savings XXXX1111")).toBe("Transfer to Savings");
    expect(cleanVendor("Transfer to Savings ****1111")).toBe("Transfer to Savings");
  });

  it("drops trailing words made only of symbols", () => {
    expect(cleanVendor("Transfer to Savings ******")).toBe("Transfer to Savings");
    expect(cleanVendor("Bluebird Cafe # 2468")).toBe("Bluebird Cafe");
  });

  it("drops several trailing noise words", () => {
    expect(cleanVendor("Bluebird Cafe 1357 ** 24680")).toBe("Bluebird Cafe");
  });

  it("keeps a trailing word with fewer than 4 digits", () => {
    expect(cleanVendor("Diner 99")).toBe("Diner 99");
    expect(cleanVendor("Lot 123")).toBe("Lot 123");
  });

  it("keeps trailing punctuation attached to letters", () => {
    expect(cleanVendor("Gadgets Inc.")).toBe("Gadgets Inc.");
    expect(cleanVendor("Deposit (Online)")).toBe("Deposit (Online)");
    expect(cleanVendor("Rosie's")).toBe("Rosie's");
  });

  it("keeps noise in the middle of the vendor", () => {
    expect(cleanVendor("Payment #12345 Received")).toBe("Payment #12345 Received");
  });

  it("never drops the first word", () => {
    expect(cleanVendor("12345")).toBe("12345");
    expect(cleanVendor("****")).toBe("****");
  });

  it("treats non-English letters as letters", () => {
    expect(cleanVendor("Café Ñandú")).toBe("Café Ñandú");
  });
});
