import { lazy, Suspense } from "react";
import type { NavDrawerProps } from "./NavDrawer";

export const preloadNavDrawer = () => import("./NavDrawer");

const NavDrawer = lazy(() =>
  preloadNavDrawer().then(({ NavDrawer }) => ({
    default: NavDrawer,
  })),
);

export function DynamicNavDrawer(props: NavDrawerProps) {
  return (
    <Suspense>
      <NavDrawer {...props} />
    </Suspense>
  );
}
