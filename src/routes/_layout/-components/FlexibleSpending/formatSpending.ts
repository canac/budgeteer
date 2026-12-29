import { formatCurrency } from "~/lib/formatters";

/** Formats "$X of $Y", or only "$X" when a fund started the month too far in the red to have any available */
export function formatSpent(spent: number, available: number): string {
  return available < 0
    ? formatCurrency(spent)
    : `${formatCurrency(spent)} of ${formatCurrency(available)}`;
}

/** Formats "$X left", or "$X over" when the amount is negative */
export function formatRemaining(amount: number): string {
  return amount < 0 ? `${formatCurrency(-amount)} over` : `${formatCurrency(amount)} left`;
}
