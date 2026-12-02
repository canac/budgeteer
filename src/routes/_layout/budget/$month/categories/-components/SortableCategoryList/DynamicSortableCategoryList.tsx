import { lazy, type ReactNode, Suspense } from "react";
import type { SortableCategoryListProps } from "./SortableCategoryList";

export const preloadSortableCategoryList = () => import("./SortableCategoryList");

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
