import { lazy, Suspense } from "react";
import type { SettleMonthModalProps } from "./SettleMonthModal";

export const preloadSettleMonthModal = () => import("./SettleMonthModal");

const SettleMonthModal = lazy(() =>
  preloadSettleMonthModal().then(({ SettleMonthModal }) => ({
    default: SettleMonthModal,
  })),
);

export function DynamicSettleMonthModal(props: SettleMonthModalProps) {
  return (
    <Suspense>
      <SettleMonthModal {...props} />
    </Suspense>
  );
}
