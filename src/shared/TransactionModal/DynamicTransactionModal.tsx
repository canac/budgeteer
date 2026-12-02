import { lazy, Suspense } from "react";
import type { TransactionModalProps } from "./TransactionModal";

export const preloadTransactionModal = () => import("./TransactionModal");

const TransactionModal = lazy(() =>
  preloadTransactionModal().then(({ TransactionModal }) => ({
    default: TransactionModal,
  })),
);

export function DynamicTransactionModal(props: TransactionModalProps) {
  return (
    <Suspense>
      <TransactionModal {...props} />
    </Suspense>
  );
}
