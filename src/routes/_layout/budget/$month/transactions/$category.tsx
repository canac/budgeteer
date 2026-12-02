import { createFileRoute } from "@tanstack/react-router";
import { CategoryDrawer } from "~/routes/_layout/budget/$month/-components/CategoryDrawer/CategoryDrawer";
import {
  categoryDrawerHead,
  loadCategoryDrawer,
} from "~/routes/_layout/budget/$month/-lib/categoryDrawerRoute";

export const Route = createFileRoute("/_layout/budget/$month/transactions/$category")({
  component: CategoryDetailsPage,
  loader: loadCategoryDrawer,
  head: categoryDrawerHead,
});

function CategoryDetailsPage() {
  const { budgetCategory } = Route.useLoaderData();
  const { month, category } = Route.useParams();

  return <CategoryDrawer budgetCategory={budgetCategory} month={month} category={category} />;
}
