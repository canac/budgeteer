import { type MantineSize, Progress } from "@mantine/core";
import classes from "./SpentProgress.module.css";

export interface SpentProgressProps {
  /** Names the bar for screen readers */
  label: string;
  spent: number;
  /** For a fund, include the balance carried in from earlier months */
  budgeted: number;
  /** Share of the month that has passed, from 0 to 1, marked with a line when set */
  pace?: number;
  size?: MantineSize | number;
}

/** A bar of the budget spent so far, which turns red when over budget */
export function SpentProgress({ label, spent, budgeted, pace, size }: SpentProgressProps) {
  const overBudget = spent > budgeted;
  const percentageSpent = budgeted > 0 ? (spent / budgeted) * 100 : 0;

  return (
    <div className={classes.root}>
      <Progress
        value={overBudget ? 100 : Math.max(0, percentageSpent)}
        color={overBudget ? "red" : "green"}
        size={size}
        radius="xl"
        aria-label={label}
      />
      {pace !== undefined && <div className={classes.marker} style={{ left: `${pace * 100}%` }} />}
    </div>
  );
}
