import { Drawer, NavLink } from "@mantine/core";
import {
  IconCalendarMonth,
  IconCategory,
  IconChartBar,
  IconFileImport,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";
import { getRouteApi, useParams } from "@tanstack/react-router";
import { useOpened } from "~/hooks/useOpened";
import { countChecklistItems } from "~/lib/checklist";
import { preloadOnHover } from "~/lib/preloadOnHover";
import { preloadPreferencesModal } from "~/shared/PreferencesModal/DynamicPreferencesModal";
import { BudgetMonthSelector } from "./BudgetMonthSelector";
import { CategorySelector } from "./CategorySelector";
import { CountBadge } from "./CountBadge";
import { MantineNavLink } from "./MantineNavLink";
import classes from "./NavDrawer.module.css";

const routeApi = getRouteApi("/_layout");

export interface NavDrawerProps {
  onClose: () => void;
  currentMonth: string | null;
  onOpenPreferences: () => void;
}

export function NavDrawer({ onClose, currentMonth, onOpenPreferences }: NavDrawerProps) {
  const { budgetMonths, categories, pastMonths, unreviewedCount } = routeApi.useLoaderData();
  const checklistCount = countChecklistItems({ pastMonths, unreviewedCount });
  const category = useParams({
    from: "/_layout/category/$category",
    shouldThrow: false,
    select: (params) => params.category,
  });
  const { close, modalProps } = useOpened({ onClose });

  return (
    <Drawer
      {...modalProps}
      title="Budgeteer"
      position="left"
      classNames={{ content: classes.root }}
      styles={{
        content: {
          backgroundColor: "#2b8a3e",
          color: "white",
        },
        header: { background: "transparent", color: "white" },
        close: { color: "white" },
      }}
    >
      <MantineNavLink
        to="/"
        label="Overview"
        leftSection={<IconChartBar size={18} />}
        rightSection={<CountBadge count={checklistCount} />}
        onClick={close}
      />
      <MantineNavLink
        to="/search"
        label="Search"
        leftSection={<IconSearch size={18} />}
        onClick={close}
      />
      <NavLink
        key={`months-${currentMonth ?? "none"}`}
        label="Months"
        leftSection={<IconCalendarMonth size={18} />}
        defaultOpened={currentMonth !== null}
        fw={currentMonth === null ? undefined : "bold"}
      >
        <BudgetMonthSelector
          budgetMonths={budgetMonths}
          currentMonth={currentMonth}
          onNavigate={close}
        />
      </NavLink>
      <NavLink
        key={`categories-${category ?? "none"}`}
        label="Categories"
        leftSection={<IconCategory size={18} />}
        defaultOpened={category !== undefined}
        fw={category === undefined ? undefined : "bold"}
      >
        <CategorySelector
          categories={categories.filter(({ deletedMonth }) => deletedMonth === null)}
          currentCategory={category ?? null}
          onNavigate={close}
        />
      </NavLink>
      <MantineNavLink
        to="/import"
        label="Import"
        leftSection={<IconFileImport size={18} />}
        rightSection={<CountBadge count={unreviewedCount} />}
        onClick={close}
      />
      <NavLink
        component="button"
        label="Preferences"
        leftSection={<IconSettings size={18} />}
        {...preloadOnHover(preloadPreferencesModal)}
        onClick={() => {
          close();
          onOpenPreferences();
        }}
      />
    </Drawer>
  );
}
