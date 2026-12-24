import { describe, expect, it } from "vitest";
import {
  connect,
  createExternalAccount,
  createExternalTransaction,
  transaction,
} from "../../test/mocks.ts";
import { getUnreviewedTransactionCount } from "./getUnreviewedTransactionCount.ts";

describe("getUnreviewedTransactionCount", () => {
  it("counts unreviewed transactions and accepted transactions changed at the bank", async () => {
    const { id } = await createExternalAccount();
    const account = connect(id);
    await Promise.all([
      createExternalTransaction({ account }),
      createExternalTransaction({ account }),
      // Accepted and unchanged: not counted
      createExternalTransaction({
        account,
        reviewed: true,
        transaction: (relation) => relation.create(transaction()),
      }),
      // Accepted then changed at the bank: counted
      createExternalTransaction({
        account,
        reviewed: true,
        changedAt: new Date(),
        transaction: (relation) => relation.create(transaction()),
      }),
    ]);

    expect(await getUnreviewedTransactionCount()).toBe(3);
  });

  it("excludes unreviewed transactions Plaid has removed", async () => {
    const { id } = await createExternalAccount();
    const account = connect(id);
    await Promise.all([
      createExternalTransaction({ account }),
      createExternalTransaction({ account, removedAt: new Date() }),
    ]);

    expect(await getUnreviewedTransactionCount()).toBe(1);
  });

  it("still counts an accepted transaction that Plaid removed", async () => {
    const account = await createExternalAccount();
    await createExternalTransaction({
      account: connect(account.id),
      reviewed: true,
      changedAt: new Date(),
      removedAt: new Date(),
      transaction: (relation) => relation.create(transaction()),
    });

    expect(await getUnreviewedTransactionCount()).toBe(1);
  });
});
