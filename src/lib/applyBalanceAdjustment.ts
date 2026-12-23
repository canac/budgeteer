import { toISOMonthString } from "~/lib/iso";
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
  await getPrisma().$transaction(async (tx) => {
    const adjustment = await tx.balanceAdjustment.upsert({
      where: { categoryId_month: key },
      create: { ...key, amount },
      update: { amount: { increment: amount } },
    });
    if (adjustment.amount === 0) {
      await tx.balanceAdjustment.delete({ where: { id: adjustment.id } });
    }
  });
}
