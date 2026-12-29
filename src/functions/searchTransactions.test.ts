import {
  connect,
  createBalanceAdjustment,
  createCategory,
  createExternalAccount,
  createExternalTransaction,
  createMove,
  createTransaction,
  transaction,
} from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { pluck, range } from "~/lib/collections";
import { searchTransactions } from "./searchTransactions.ts";

describe("searchTransactions", () => {
  const names = (result?: Awaited<ReturnType<typeof searchTransactions>>) =>
    (result?.transactions ?? []).map((row) =>
      row.kind === "transaction" ? row.vendor : row.description,
    );

  const createTestMove = async (
    description: string,
    {
      leftoversMonth = "",
      month = "2025-02",
      amount = 100,
      sourceId = "",
      destinationId = "",
    } = {},
  ) => {
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    return createMove({
      leftoversMonth: leftoversMonth || null,
      description,
      lines: (line) =>
        line.create([
          { categoryId: sourceId || source.id, month, amount: -amount },
          { categoryId: destinationId || destination.id, month, amount, destination: true },
        ]),
    });
  };

  const createTestAdjustment = async ({ month = "2025-02", amount = 100 } = {}) => {
    const { id } = await createCategory();
    return createBalanceAdjustment({
      category: connect(id),
      month,
      amount,
    });
  };

  it("filters by date range inclusively", async () => {
    await Promise.all([
      createTransaction({ date: "2025-01-01", vendor: "Before" }),
      createTransaction({ date: "2025-02-15", vendor: "Inside" }),
      createTransaction({ date: "2025-03-31", vendor: "After" }),
    ]);

    const result = await searchTransactions({
      data: { pageSize: 10, fromDate: "2025-02-01", toDate: "2025-02-28" },
    });
    expect(names(result)).toEqual(["Inside"]);
  });

  it("filters by exact vendor", async () => {
    await Promise.all([
      createTransaction({ vendor: "Costco" }),
      createTransaction({ vendor: "Costco Gas" }),
    ]);

    const result = await searchTransactions({ data: { pageSize: 10, vendor: "Costco" } });
    expect(names(result)).toEqual(["Costco"]);
  });

  it("filters by category", async () => {
    const category = await createCategory({ name: "Groceries" });
    await Promise.all([
      createTransaction({
        vendor: "Matched",
        transactionCategories: (split) => split.create([{ amount: -100, categoryId: category.id }]),
      }),
      createTransaction({ vendor: "Unmatched" }),
    ]);

    const result = await searchTransactions({ data: { pageSize: 10, categoryId: category.id } });
    expect(names(result)).toEqual(["Matched"]);
  });

  it("filters by external account", async () => {
    const [account, otherAccount] = await Promise.all([
      createExternalAccount(),
      createExternalAccount(),
    ]);

    await Promise.all([
      createExternalTransaction({
        account: connect(account.id),
        transaction: (relation) => relation.create(transaction({ vendor: "Matched" })),
      }),
      createExternalTransaction({
        account: connect(otherAccount.id),
        transaction: (relation) => relation.create(transaction({ vendor: "OtherAccount" })),
      }),
      createTransaction({ vendor: "Manual" }),
    ]);

    const result = await searchTransactions({ data: { pageSize: 10, accountId: account.id } });
    expect(names(result)).toEqual(["Matched"]);
  });

  it("excludes balance adjustments when no type is given", async () => {
    await Promise.all([
      createTransaction({ vendor: "Normal", date: "2025-02-10" }),
      createTestAdjustment(),
    ]);

    const result = await searchTransactions({
      data: { pageSize: 10, fromDate: "2025-02-01", toDate: "2025-02-28" },
    });
    expect(names(result)).toEqual(["Normal"]);
  });

  it("filters by balance adjustment type", async () => {
    const [, january, february] = await Promise.all([
      createTransaction({ vendor: "Normal" }),
      createTestAdjustment({ month: "2025-01", amount: -900 }),
      createTestAdjustment({ month: "2025-02", amount: 100 }),
      createTestAdjustment({ month: "2025-03" }),
    ]);

    const data = { pageSize: 10, type: "ADJUSTMENT", toDate: "2025-02-28" } as const;
    const [byDate, byAmount] = await Promise.all([
      searchTransactions({ data }),
      searchTransactions({ data: { ...data, sort: "amount", pageSize: 1 } }),
    ]);

    expect(byDate.transactions).toMatchObject([
      { kind: "adjustment", id: february.id, date: "2025-02-01", amount: 100 },
      { kind: "adjustment", id: january.id, date: "2025-01-01", amount: -900 },
    ]);
    expect(pluck(byAmount.transactions, "id")).toEqual([january.id]);
    expect(byAmount.total).toBe(2);
  });

  it("filters by transfer and leftovers types", async () => {
    await Promise.all([
      createTransaction({ vendor: "Normal" }),
      createTestMove("Moved"),
      createTestMove("Rolled", { leftoversMonth: "2025-02" }),
    ]);

    const [transfers, leftovers] = await Promise.all([
      searchTransactions({ data: { pageSize: 10, type: "TRANSFER" } }),
      searchTransactions({ data: { pageSize: 10, type: "LEFTOVERS" } }),
    ]);
    expect(names(transfers)).toEqual(["Moved"]);
    expect(names(leftovers)).toEqual(["Rolled"]);
  });

  it("filters by transaction type", async () => {
    await Promise.all([
      createTransaction({ vendor: "Normal" }),
      createTestMove("Moved"),
      createTestAdjustment(),
    ]);

    const result = await searchTransactions({ data: { pageSize: 10, type: "TRANSACTION" } });
    expect(names(result)).toEqual(["Normal"]);
  });

  it("combines filters with AND", async () => {
    const category = await createCategory({ name: "Dining" });
    const withCategory = (vendor: string, date: string) =>
      createTransaction({
        vendor,
        date,
        transactionCategories: (split) => split.create([{ amount: -100, categoryId: category.id }]),
      });

    await Promise.all([
      withCategory("Chipotle", "2025-02-10"),
      withCategory("Chipotle", "2025-05-10"),
      createTransaction({ vendor: "Chipotle", date: "2025-02-12" }),
      createTestMove("Chipotle", { destinationId: category.id }),
    ]);

    const result = await searchTransactions({
      data: {
        pageSize: 10,
        vendor: "Chipotle",
        categoryId: category.id,
        fromDate: "2025-02-01",
        toDate: "2025-02-28",
        type: "TRANSACTION",
      },
    });

    expect(pluck(result.transactions, "date")).toEqual(["2025-02-10"]);
  });

  it("orders by date descending", async () => {
    await Promise.all([
      createTransaction({ date: "2025-02-01", vendor: "Old" }),
      createTransaction({ date: "2025-02-20", vendor: "New" }),
      createTransaction({ date: "2025-02-10", vendor: "Mid" }),
    ]);

    const result = await searchTransactions({
      data: { pageSize: 10, fromDate: "2025-02-01", toDate: "2025-02-28" },
    });
    expect(names(result)).toEqual(["New", "Mid", "Old"]);
  });

  it("returns the total count alongside the page of transactions", async () => {
    await Promise.all(
      range(5).map((index) =>
        createTransaction({ date: `2025-02-0${index + 1}`, vendor: "Costco" }),
      ),
    );

    const result = await searchTransactions({ data: { pageSize: 2, vendor: "Costco" } });

    expect(result.total).toBe(5);
    expect(result.transactions).toHaveLength(2);
  });

  it("paginates", async () => {
    await Promise.all(
      range(5).map((index) =>
        createTransaction({ date: `2025-02-0${index + 1}`, vendor: `V${index}` }),
      ),
    );

    const [page1, page2, page3] = await Promise.all([
      searchTransactions({ data: { page: 1, pageSize: 2, fromDate: "2025-02-01" } }),
      searchTransactions({ data: { page: 2, pageSize: 2, fromDate: "2025-02-01" } }),
      searchTransactions({ data: { page: 3, pageSize: 2, fromDate: "2025-02-01" } }),
    ]);

    expect(page1.total).toBe(5);
    expect(names(page1)).toEqual(["V4", "V3"]);
    expect(names(page2)).toEqual(["V2", "V1"]);
    expect(names(page3)).toEqual(["V0"]);
  });

  it("sorts by absolute amount, largest first", async () => {
    await Promise.all([
      createTransaction({ vendor: "Small", date: "2025-02-20", amount: -500 }),
      createTransaction({ vendor: "Refund", date: "2025-02-10", amount: 2000 }),
      createTransaction({ vendor: "Big", date: "2025-02-01", amount: -9000 }),
    ]);

    const result = await searchTransactions({
      data: { pageSize: 10, fromDate: "2025-01-01", sort: "amount" },
    });
    expect(names(result)).toEqual(["Big", "Refund", "Small"]);
  });

  it("sorts moves by the amount settled into the destination", async () => {
    await Promise.all([
      createTransaction({ vendor: "Purchase", date: "2025-02-20", amount: -500 }),
      createTestMove("Transfer", { month: "2025-01", amount: 1000 }),
    ]);

    const result = await searchTransactions({
      data: { pageSize: 10, fromDate: "2025-01-01", sort: "amount" },
    });
    expect(names(result)).toEqual(["Transfer", "Purchase"]);
  });

  it("merges moves into the date order across pages", async () => {
    await Promise.all([
      createTransaction({ vendor: "Newest", date: "2025-03-20" }),
      createTestMove("Middle"),
      createTransaction({ vendor: "Oldest", date: "2025-02-10" }),
    ]);

    const [page1, page2] = await Promise.all(
      [1, 2].map((page) =>
        searchTransactions({ data: { page, pageSize: 2, fromDate: "2025-02-01" } }),
      ),
    );

    expect(page1?.total).toBe(3);
    expect(names(page1)).toEqual(["Newest", "Middle"]);
    expect(names(page2)).toEqual(["Oldest"]);
  });

  it("finds moves that touch the category", async () => {
    const category = await createCategory();
    await Promise.all([
      createTestMove("Into", { month: "2025-03", destinationId: category.id }),
      createTestMove("Out of", { month: "2025-01", sourceId: category.id }),
      createTestMove("Elsewhere"),
    ]);

    const result = await searchTransactions({ data: { pageSize: 10, categoryId: category.id } });
    expect(names(result)).toEqual(["Into", "Out of"]);
  });

  it.each([
    { fromDate: "2025-02-28", toDate: "2025-02-28", found: ["Moved"] },
    { fromDate: "2025-02-15", toDate: "2025-03-15", found: ["Moved"] },
    { fromDate: "2025-02-01", toDate: "2025-02-27", found: [] },
    { fromDate: "2025-03-01", toDate: "2025-03-31", found: [] },
  ])("dates moves on their month's last day: $fromDate to $toDate", async (options) => {
    const { found, ...range } = options;
    await createTestMove("Moved");

    const result = await searchTransactions({ data: { pageSize: 10, ...range } });

    expect(names(result)).toEqual(found);
    expect(result.total).toBe(found.length);
  });

  it.each([
    { fromDate: "2025-02-28", toDate: "2025-03-01", found: ["2025-02-28"] },
    { fromDate: "2025-03-01", toDate: "2025-03-31", found: ["2025-03-01"] },
    { fromDate: "2025-03-02", toDate: "2025-03-31", found: [] },
  ])("finds leftovers once by either month: $fromDate to $toDate", async (options) => {
    const { found, ...range } = options;
    const [source, destination] = await Promise.all([createCategory(), createCategory()]);
    await createMove({
      leftoversMonth: "2025-02",
      lines: (line) =>
        line.create([
          { categoryId: source.id, month: "2025-02", amount: -100 },
          { categoryId: destination.id, month: "2025-03", amount: 100, destination: true },
        ]),
    });

    const result = await searchTransactions({ data: { pageSize: 10, ...range } });

    expect(pluck(result.transactions, "date")).toEqual(found);
    expect(result.total).toBe(found.length);
  });

  it("dates adjustments on their month's first day", async () => {
    await createTestAdjustment();

    const [from, after] = await Promise.all(
      ["2025-02-01", "2025-02-02"].map((fromDate) =>
        searchTransactions({ data: { pageSize: 10, type: "ADJUSTMENT", fromDate } }),
      ),
    );

    expect([from?.total, after?.total]).toEqual([1, 0]);
  });

  it("leaves moves out of vendor searches", async () => {
    await Promise.all([
      createTransaction({ vendor: "Costco", date: "2025-02-10" }),
      createTestMove("Costco"),
    ]);

    const result = await searchTransactions({ data: { pageSize: 10, vendor: "Costco" } });
    expect(result.transactions).toMatchObject([{ kind: "transaction" }]);
  });

  it("breaks amount ties by newest date", async () => {
    await Promise.all([
      createTransaction({ vendor: "Old", date: "2025-02-01", amount: -100 }),
      createTransaction({ vendor: "New", date: "2025-02-20", amount: 100 }),
    ]);

    const result = await searchTransactions({
      data: { pageSize: 10, fromDate: "2025-01-01", sort: "amount" },
    });
    expect(names(result)).toEqual(["New", "Old"]);
  });

  it("paginates across the amount order", async () => {
    await Promise.all(
      range(5).map((index) =>
        createTransaction({
          date: `2025-02-0${index + 1}`,
          vendor: `V${index}`,
          amount: -(5 - index) * 100,
        }),
      ),
    );

    const [page1, page2, page3] = await Promise.all(
      [1, 2, 3].map((page) =>
        searchTransactions({ data: { page, pageSize: 2, fromDate: "2025-01-01", sort: "amount" } }),
      ),
    );

    expect(page1?.total).toBe(5);
    expect(names(page1)).toEqual(["V0", "V1"]);
    expect(names(page2)).toEqual(["V2", "V3"]);
    expect(names(page3)).toEqual(["V4"]);
  });

  it("does not count the sort as a filter", async () => {
    await expect(searchTransactions({ data: { pageSize: 10, sort: "amount" } })).rejects.toThrow(
      "At least one filter is required",
    );
  });

  it("throws when no filter is provided", async () => {
    await expect(searchTransactions({ data: { pageSize: 10 } })).rejects.toThrow(
      "At least one filter is required",
    );
  });
});
