import { lazy, Suspense } from "react";
import type { TransferModalProps } from "./TransferModal";

export const preloadTransferModal = () => import("./TransferModal");

const TransferModal = lazy(() =>
  preloadTransferModal().then(({ TransferModal }) => ({
    default: TransferModal,
  })),
);

export function DynamicTransferModal(props: TransferModalProps) {
  return (
    <Suspense>
      <TransferModal {...props} />
    </Suspense>
  );
}
