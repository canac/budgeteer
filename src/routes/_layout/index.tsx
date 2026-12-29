import { Stack, Title } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { getOverview } from "~/functions/getOverview";
import { monthFormatter } from "~/lib/formatters";
import { MantineLink } from "~/shared/MantineLink/MantineLink";
import { PageContainer } from "~/shared/PageContainer/PageContainer";
import { Checklist } from "./-components/Checklist/Checklist";
import { FlexibleSpending } from "./-components/FlexibleSpending/FlexibleSpending";
import classes from "./index.module.css";

const layoutRoute = getRouteApi("/_layout");

export const Route = createFileRoute("/_layout/")({
  component: OverviewPage,
  loader: () => getOverview(),
  head: () => ({ meta: [{ title: "Overview | Budgeteer" }] }),
});

function OverviewPage() {
  const { month, flexibleSpent, flexibleAvailable, monthProgressionPercentage, categories } =
    Route.useLoaderData();
  const { pastMonths, unreviewedCount } = layoutRoute.useLoaderData();

  return (
    <PageContainer>
      <Stack className="list-column" gap="xl">
        <Title order={1}>
          <MantineLink to="/budget/$month" params={{ month }} c="inherit" inherit>
            {monthFormatter.format(parseISO(month))}
            <span className={classes.monthIcon}>
              <IconExternalLink />
            </span>
          </MantineLink>
        </Title>
        <Checklist month={month} pastMonths={pastMonths} unreviewedCount={unreviewedCount} />
        <FlexibleSpending
          flexibleSpent={flexibleSpent}
          flexibleAvailable={flexibleAvailable}
          monthProgressionPercentage={monthProgressionPercentage}
          categories={categories}
        />
      </Stack>
    </PageContainer>
  );
}
