import { lazy, Suspense } from "react";
import type { DeleteRuleModalProps } from "./DeleteRuleModal";

export const preloadDeleteRuleModal = () => import("./DeleteRuleModal");

const DeleteRuleModal = lazy(() =>
  preloadDeleteRuleModal().then(({ DeleteRuleModal }) => ({
    default: DeleteRuleModal,
  })),
);

export function DynamicDeleteRuleModal(props: DeleteRuleModalProps) {
  return (
    <Suspense>
      <DeleteRuleModal {...props} />
    </Suspense>
  );
}
