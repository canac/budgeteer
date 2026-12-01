import { lazy, type ReactNode, Suspense } from "react";
import type { SortableCategoryListProps } from "~/components/SortableCategoryList";

export const preloadSortableCategoryList = () => import("~/components/SortableCategoryList");

const SortableCategoryList = lazy(() =>
  preloadSortableCategoryList().then(({ SortableCategoryList }) => ({
    default: SortableCategoryList,
  })),
);

export function DynamicSortableCategoryList({
  fallback,
  ...props
}: SortableCategoryListProps & { fallback: ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <SortableCategoryList {...props} />
    </Suspense>
  );
}
