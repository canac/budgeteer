import { lazy, Suspense } from "react";
import type { RuleModalProps } from "./RuleModal";

export const preloadRuleModal = () => import("./RuleModal");

const RuleModal = lazy(() => preloadRuleModal().then(({ RuleModal }) => ({ default: RuleModal })));

export function DynamicRuleModal(props: RuleModalProps) {
  return (
    <Suspense>
      <RuleModal {...props} />
    </Suspense>
  );
}
