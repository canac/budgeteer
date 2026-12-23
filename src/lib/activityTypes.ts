/** Search filter values */
export const activityTypes = ["TRANSACTION", "TRANSFER", "LEFTOVERS", "ADJUSTMENT"] as const;
export type ActivityType = (typeof activityTypes)[number];

export const activityLabels: Record<ActivityType, string> = {
  TRANSACTION: "Transaction",
  TRANSFER: "Transfer",
  LEFTOVERS: "Leftovers",
  ADJUSTMENT: "Balance Adjustment",
};
