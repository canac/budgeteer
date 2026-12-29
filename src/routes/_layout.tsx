import { AppShell, Box, Burger, Container, Group, Loader } from "@mantine/core";
import { useDisclosure, useMounted } from "@mantine/hooks";
import { createFileRoute, Outlet, useParams, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { getBudgetMonths } from "~/functions/getBudgetMonths";
import { getCategories } from "~/functions/getCategories";
import { getPastMonths } from "~/functions/getPastMonths";
import { getUnreviewedTransactionCount } from "~/functions/getUnreviewedTransactionCount";
import { usePreloadWhenIdle } from "~/hooks/usePreloadWhenIdle";
import { useReduceMotion } from "~/hooks/useReduceMotion";
import { useRouterLoading } from "~/hooks/useRouterLoading";
import { preloadOnHover } from "~/lib/preloadOnHover";
import { DynamicCreateMenu } from "~/shared/CreateMenu/DynamicCreateMenu";
import { MantineLink } from "~/shared/MantineLink/MantineLink";
import { DynamicNavDrawer, preloadNavDrawer } from "~/shared/NavDrawer/DynamicNavDrawer";
import { DynamicPreferencesModal } from "~/shared/PreferencesModal/DynamicPreferencesModal";
import { DynamicTransactionModal } from "~/shared/TransactionModal/DynamicTransactionModal";
import { DynamicTransferModal } from "~/shared/TransferModal/DynamicTransferModal";

export const Route = createFileRoute("/_layout")({
  component: LayoutRoute,
  loader: {
    handler: async () => {
      const [budgetMonths, categories, pastMonths, unreviewedCount] = await Promise.all([
        getBudgetMonths(),
        getCategories(),
        getPastMonths(),
        getUnreviewedTransactionCount(),
      ]);
      return { budgetMonths, categories, pastMonths, unreviewedCount };
    },
    // The checklist picks its items on mount, so it can't start from cached data
    staleReloadMode: "blocking",
  },
  // This route stays mounted, so opening the overview wouldn't refresh the checklist by default
  shouldReload: ({ location, preload }) =>
    !preload && location.pathname === "/" ? true : undefined,
});

function LayoutRoute() {
  const router = useRouter();
  const [transactionOpened, { open: openTransaction, close: closeTransaction }] =
    useDisclosure(false);
  const [transferOpened, { open: openTransfer, close: closeTransfer }] = useDisclosure(false);
  const [drawerOpened, { open: openDrawer, close: closeDrawer }] = useDisclosure(false);
  const [preferencesOpened, { open: openPreferences, close: closePreferences }] =
    useDisclosure(false);
  const month = useParams({
    from: "/_layout/budget/$month",
    shouldThrow: false,
    select: (params) => params.month,
  });
  const loading = useRouterLoading();
  const mounted = useMounted();
  const { reduceMotion } = useReduceMotion();
  usePreloadWhenIdle(preloadNavDrawer);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-reduce-motion", reduceMotion);
  }, [reduceMotion]);

  const handleUpdate = async () => {
    await router.invalidate();
  };

  return (
    <>
      {transactionOpened && (
        <DynamicTransactionModal onClose={closeTransaction} onSave={handleUpdate} />
      )}
      {transferOpened && <DynamicTransferModal onClose={closeTransfer} onSave={handleUpdate} />}
      {preferencesOpened && <DynamicPreferencesModal onClose={closePreferences} />}

      {drawerOpened && (
        <DynamicNavDrawer
          onClose={closeDrawer}
          currentMonth={month ?? null}
          onOpenPreferences={openPreferences}
        />
      )}

      <AppShell header={{ height: 60 }} padding="md">
        <AppShell.Header
          style={{
            background: "linear-gradient(135deg, #51cf66ff 0%, #0d8523ff 100%)",
            color: "white",
          }}
        >
          <Container size="xl" h="100%">
            <Group h="100%" gap="sm">
              <Burger
                {...preloadOnHover(preloadNavDrawer)}
                onClick={openDrawer}
                color="white"
                size="md"
                aria-label="Open navigation"
              />
              <MantineLink to="/" c="white" underline="never" fz="xl" fw="bold">
                Budgeteer
              </MantineLink>
              {mounted && loading && <Loader size="sm" color="white" />}
              <Box flex={1} />
              <DynamicCreateMenu onNewTransaction={openTransaction} onNewTransfer={openTransfer} />
            </Group>
          </Container>
        </AppShell.Header>

        <AppShell.Main>
          <Outlet />
        </AppShell.Main>
      </AppShell>
    </>
  );
}
