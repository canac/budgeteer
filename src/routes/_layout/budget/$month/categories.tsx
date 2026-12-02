import { Button, ButtonGroup, Card, Group, Stack, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconArrowsUpDown, IconCheck, IconPlus } from "@tabler/icons-react";
import { createFileRoute, getRouteApi, Outlet, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useSyncedState } from "~/hooks/useSyncedState";
import { preloadOnHover } from "~/lib/preloadOnHover";
import {
  DynamicCategoryModal,
  preloadCategoryModal,
} from "~/shared/CategoryModal/DynamicCategoryModal";
import classes from "./categories.module.css";
import {
  CategoryItem,
  type CategoryViewMode,
} from "./categories/-components/CategoryItem/CategoryItem";
import {
  DynamicSortableCategoryList,
  preloadSortableCategoryList,
} from "./categories/-components/SortableCategoryList/DynamicSortableCategoryList";

export const Route = createFileRoute("/_layout/budget/$month/categories")({
  component: CategoriesPage,
});

const budgetRoute = getRouteApi("/_layout/budget/$month");

function CategoriesPage() {
  const router = useRouter();
  const { budget, budgetCategories } = budgetRoute.useLoaderData();
  const [viewMode, setViewMode] = useState<CategoryViewMode>("budgeted");
  const [reordering, setReordering] = useState(false);

  const [categories, setCategories] = useSyncedState(budgetCategories);

  const plainList = categories.map((budgetCategory) => (
    <CategoryItem key={budgetCategory.id} budgetCategory={budgetCategory} viewMode={viewMode} />
  ));

  const [createModalOpen, { open: openCreateModal, close: closeCreateModal }] =
    useDisclosure(false);

  return (
    <>
      <Card shadow="sm">
        <Stack gap="xs">
          <Group justify="space-between">
            <Title order={2} className={classes.heading}>
              Categories
            </Title>
            <ButtonGroup className={classes.viewToggle}>
              <Button
                variant={viewMode === "budgeted" ? "filled" : "outline"}
                size="xs"
                onClick={() => setViewMode("budgeted")}
              >
                Budgeted
              </Button>
              <Button
                variant={viewMode === "spent" ? "filled" : "outline"}
                size="xs"
                onClick={() => setViewMode("spent")}
              >
                Spent
              </Button>
              <Button
                variant={viewMode === "balance" ? "filled" : "outline"}
                size="xs"
                onClick={() => setViewMode("balance")}
              >
                Balance
              </Button>
            </ButtonGroup>
          </Group>
          {reordering ? (
            <DynamicSortableCategoryList
              month={budget.month}
              categories={categories}
              onCategoriesChange={setCategories}
              viewMode={viewMode}
              fallback={plainList}
            />
          ) : (
            plainList
          )}
          <Group justify="space-evenly">
            <Button
              variant="subtle"
              leftSection={<IconPlus />}
              {...preloadOnHover(preloadCategoryModal)}
              onClick={() => openCreateModal()}
            >
              Add Category
            </Button>

            {reordering ? (
              <Button
                variant="subtle"
                color="green"
                leftSection={<IconCheck />}
                onClick={() => setReordering(false)}
              >
                Done Reordering
              </Button>
            ) : (
              <Button
                variant="subtle"
                leftSection={<IconArrowsUpDown />}
                {...preloadOnHover(preloadSortableCategoryList)}
                onClick={() => setReordering(true)}
              >
                Reorder
              </Button>
            )}
          </Group>
        </Stack>
      </Card>

      <Outlet />

      {createModalOpen && (
        <DynamicCategoryModal
          onClose={closeCreateModal}
          onSave={() => router.invalidate()}
          month={budget.month}
        />
      )}
    </>
  );
}
