import { createFileRoute } from "@tanstack/react-router";
import { CategoryDrawer } from "~/components/CategoryDrawer";
import { categoryDrawerHead, loadCategoryDrawer } from "~/lib/categoryDrawerRoute";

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
