import { Card, Collapse, Text, Title, UnstyledButton } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconChevronDown, IconExternalLink } from "@tabler/icons-react";
import { useRouter } from "@tanstack/react-router";
import { type ReactNode, useRef, useState } from "react";
import type { PastMonth } from "~/functions/getPastMonths";
import { getBudgetByMonth } from "~/functions/getBudgetByMonth";
import { usePreloadWhenIdle } from "~/hooks/usePreloadWhenIdle";
import { countChecklistItems } from "~/lib/checklist";
import { pluck } from "~/lib/collections";
import { extractErrorMessage } from "~/lib/error";
import { amountSignClassname, formatCurrency, formatPastMonth } from "~/lib/formatters";
import { showNotification } from "~/shared/LazyNotifications/LazyNotifications";
import { MantineActionIconLink } from "~/shared/MantineActionIconLink/MantineActionIconLink";
import {
  DynamicSettleMonthModal,
  preloadSettleMonthModal,
} from "~/shared/SettleMonthModal/DynamicSettleMonthModal";
import classes from "./Checklist.module.css";
import { ChecklistItem } from "./ChecklistItem";

function describeLeftovers({ leftovers, settled }: PastMonth): ReactNode {
  if (settled) {
    return "Nothing left over";
  }
  if (leftovers === 0) {
    return "Evens out, but some categories have a balance";
  }
  return (
    <>
      <span className={amountSignClassname(leftovers)}>{formatCurrency(leftovers)}</span> left over
    </>
  );
}

function describeUnreviewed(count: number): string {
  if (count === 0) {
    return "Nothing to review";
  }
  return `${count} ${count === 1 ? "transaction" : "transactions"} waiting`;
}

function describeRemaining(count: number): string {
  if (count === 0) {
    // Keeps the line's height so finishing the last item doesn't shift the page
    return "\u00A0";
  }
  return count === 1 ? "1 item needs your attention" : `${count} items need your attention`;
}

export interface ChecklistProps {
  /** The current month (YYYY-MM) */
  month: string;
  /** Oldest first */
  pastMonths: PastMonth[];
  unreviewedCount: number;
}

export function Checklist({ month: currentMonth, pastMonths, unreviewedCount }: ChecklistProps) {
  const router = useRouter();
  const [loadingMonth, setLoadingMonth] = useState<string | null>(null);
  const latestMonth = useRef<string | null>(null);
  const [settling, setSettling] = useState<Awaited<ReturnType<typeof getBudgetByMonth>> | null>(
    null,
  );
  usePreloadWhenIdle(preloadSettleMonthModal);

  const unsettledMonths = pluck(
    pastMonths.filter(({ settled }) => !settled),
    "month",
  );
  // Items finished during this visit stay listed, so they show as checked instead of vanishing
  const [listedMonths, setListedMonths] = useState(unsettledMonths);
  const newMonths = unsettledMonths.filter((month) => !listedMonths.includes(month));
  if (newMonths.length > 0) {
    setListedMonths([...listedMonths, ...newMonths]);
  }
  const months = pastMonths.filter(({ month }) => listedMonths.includes(month));
  const reviewed = unreviewedCount === 0;
  const [reviewListed, setReviewListed] = useState(!reviewed);
  if (!reviewed && !reviewListed) {
    setReviewListed(true);
  }
  const remainingCount = countChecklistItems({ pastMonths, unreviewedCount });
  const [opened, { toggle }] = useDisclosure(true);

  const openSettle = async (month: string) => {
    if (latestMonth.current === month) {
      return;
    }
    latestMonth.current = month;
    setLoadingMonth(month);
    // Another month may be picked while this one loads
    const isLatest = () => latestMonth.current === month;
    await getBudgetByMonth({ data: { month } })
      .then((budget) => {
        if (isLatest()) {
          setSettling(budget);
        }
      })
      .catch((error: unknown) => {
        if (isLatest()) {
          void showNotification({
            title: `Failed to open ${formatPastMonth(month, currentMonth)} budget`,
            message: extractErrorMessage(error),
            color: "red",
          });
        }
      })
      .finally(() => {
        if (isLatest()) {
          latestMonth.current = null;
          setLoadingMonth(null);
        }
      });
  };

  if (!reviewListed && months.length === 0) {
    return null;
  }

  return (
    <Card shadow="sm">
      {settling && (
        <DynamicSettleMonthModal
          month={settling.month}
          leftovers={settling.budgetCategories.filter(
            ({ category, balance }) => !category.accumulating && balance !== 0,
          )}
          destinations={settling.leftoversDestinations}
          existingDestinationIds={settling.leftoversDestinationIds}
          onClose={() => setSettling(null)}
          onSave={() => router.invalidate()}
        />
      )}
      <Title order={2} size="h3">
        <UnstyledButton className={classes.header} onClick={toggle} aria-expanded={opened}>
          <span>
            Checklist{" "}
            <Text span display="block" size="sm" c="dimmed">
              {describeRemaining(remainingCount)}
            </Text>
          </span>
          <IconChevronDown size={18} className={classes.chevron} />
        </UnstyledButton>
      </Title>
      <Collapse expanded={opened}>
        <div className={classes.items}>
          {reviewListed && (
            <ChecklistItem
              done={reviewed}
              label="Review transactions"
              detail={describeUnreviewed(unreviewedCount)}
              to="/import"
            />
          )}
          {months.map((pastMonth) => {
            const { month, settled } = pastMonth;
            const name = formatPastMonth(month, currentMonth);
            return (
              <ChecklistItem
                key={month}
                done={settled}
                loading={month === loadingMonth}
                label={`Settle ${name} budget`}
                detail={describeLeftovers(pastMonth)}
                onClick={settled ? undefined : () => void openSettle(month)}
                action={
                  <MantineActionIconLink
                    to="/budget/$month"
                    params={{ month }}
                    variant="subtle"
                    size="lg"
                    color="gray"
                    aria-label={`Open ${name} budget`}
                  >
                    <IconExternalLink />
                  </MantineActionIconLink>
                }
              />
            );
          })}
        </div>
      </Collapse>
    </Card>
  );
}
