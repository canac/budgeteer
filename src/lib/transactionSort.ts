export const transactionSorts = ["date", "amount"] as const;
export type TransactionSort = (typeof transactionSorts)[number];

/** Orders by absolute amount, largest first. Equal amounts keep their incoming order. */
export function sortByAmount<T>(items: T[], getAmount: (item: T) => number): T[] {
  return items.toSorted(
    (first, second) => Math.abs(getAmount(second)) - Math.abs(getAmount(first)),
  );
}
