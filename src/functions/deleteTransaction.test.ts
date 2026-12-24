import { createExternalTransaction, createTransaction, transaction } from "test/mocks.ts";
import { describe, expect, it } from "vitest";
import { getPrisma } from "../../test/helpers.ts";
import { deleteTransaction } from "./deleteTransaction.ts";

describe("deleteTransaction", () => {
  const prisma = getPrisma();

  it("deletes the transaction", async () => {
    const tx = await createTransaction();

    await deleteTransaction({ data: { transactionId: tx.id } });

    const deleted = await prisma.orm.public.Transaction.where({ id: tx.id }).first();
    expect(deleted).toBeNull();
  });

  it("marks the external transaction unreviewed", async () => {
    const external = await createExternalTransaction({
      reviewed: true,
      transaction: (relation) => relation.create(transaction()),
    });
    const tx = await prisma.orm.public.Transaction.where({
      externalId: external.id,
    }).firstOrThrow();

    await deleteTransaction({ data: { transactionId: tx.id } });

    const updated = await prisma.orm.public.ExternalTransaction.where({
      id: external.id,
    }).firstOrThrow();
    expect(updated.reviewed).toBe(false);
  });
});
