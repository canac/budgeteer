import { lazy, Suspense } from "react";
import type { LeftoversTransferModalProps } from "./LeftoversTransferModal";

export const preloadLeftoversTransferModal = () => import("./LeftoversTransferModal");

const LeftoversTransferModal = lazy(() =>
  preloadLeftoversTransferModal().then(({ LeftoversTransferModal }) => ({
    default: LeftoversTransferModal,
  })),
);

export function DynamicLeftoversTransferModal(props: LeftoversTransferModalProps) {
  return (
    <Suspense>
      <LeftoversTransferModal {...props} />
    </Suspense>
  );
}
