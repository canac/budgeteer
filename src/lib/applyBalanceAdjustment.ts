import { toISOMonthString } from "~/lib/iso";
import { orThrow } from "~/lib/orThrow";
import { getPrisma } from "~/lib/prisma";

/** Adds `amount` to the category's one adjustment for the month, removing it once it nets to zero */
export async function applyBalanceAdjustment({
  categoryId,
  month,
  amount,
}: {
  categoryId: string;
  month: Date;
  amount: number;
}): Promise<void> {
  if (amount === 0) {
    return;
  }

  const key = { categoryId, month: toISOMonthString(month) };
  await getPrisma().transaction(async (tx) => {
    // Locks the row so concurrent calls add up
    const adjustment = await tx.orm.public.BalanceAdjustment.upsert({
      create: { ...key, amount: 0 },
      update: { updatedAt: new Date() },
      conflictOn: ["categoryId", "month"],
    });
    const row = tx.orm.public.BalanceAdjustment.where({ id: adjustment.id });
    const total = adjustment.amount + amount;
    await orThrow(total === 0 ? row.deleteFirst() : row.updateFirst({ amount: total }));
  });
}
