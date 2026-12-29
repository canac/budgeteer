import type { PastMonth } from "~/functions/getPastMonths";

/** Counts the unfinished checklist items: one per unsettled month, plus one for all reviews */
export function countChecklistItems({
  pastMonths,
  unreviewedCount,
}: {
  pastMonths: PastMonth[];
  unreviewedCount: number;
}): number {
  return pastMonths.filter(({ settled }) => !settled).length + (unreviewedCount > 0 ? 1 : 0);
}
