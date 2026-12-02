import { lazy, Suspense } from "react";
import type { CategoryModalProps } from "./CategoryModal";

export const preloadCategoryModal = () => import("./CategoryModal");

const CategoryModal = lazy(() =>
  preloadCategoryModal().then(({ CategoryModal }) => ({
    default: CategoryModal,
  })),
);

export function DynamicCategoryModal(props: CategoryModalProps) {
  return (
    <Suspense>
      <CategoryModal {...props} />
    </Suspense>
  );
}
