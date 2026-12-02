import { lazy, Suspense } from "react";
import type { PreferencesModalProps } from "./PreferencesModal";

export const preloadPreferencesModal = () => import("./PreferencesModal");

const PreferencesModal = lazy(() =>
  preloadPreferencesModal().then(({ PreferencesModal }) => ({
    default: PreferencesModal,
  })),
);

export function DynamicPreferencesModal(props: PreferencesModalProps) {
  return (
    <Suspense>
      <PreferencesModal {...props} />
    </Suspense>
  );
}
