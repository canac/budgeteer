import { lazy, Suspense } from "react";
import type { DeleteCategoryModalProps } from "./DeleteCategoryModal";

export const preloadDeleteCategoryModal = () => import("./DeleteCategoryModal");

const DeleteCategoryModal = lazy(() =>
  preloadDeleteCategoryModal().then(({ DeleteCategoryModal }) => ({
    default: DeleteCategoryModal,
  })),
);

export function DynamicDeleteCategoryModal(props: DeleteCategoryModalProps) {
  return (
    <Suspense>
      <DeleteCategoryModal {...props} />
    </Suspense>
  );
}
