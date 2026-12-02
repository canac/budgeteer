import { ActionIcon } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { lazy, Suspense, useState } from "react";
import { preloadOnHover } from "~/lib/preloadOnHover";
import { preloadTransactionModal } from "~/shared/TransactionModal/DynamicTransactionModal";
import { preloadTransferModal } from "~/shared/TransferModal/DynamicTransferModal";
import type { CreateMenuProps } from "./CreateMenu";

const CreateMenu = lazy(() =>
  import("./CreateMenu").then(({ CreateMenu }) => ({
    default: CreateMenu,
  })),
);

export type DynamicCreateMenuProps = Pick<CreateMenuProps, "onNewTransaction" | "onNewTransfer">;

export function DynamicCreateMenu(props: DynamicCreateMenuProps) {
  const [requested, setRequested] = useState(false);
  const [clicked, setClicked] = useState(false);
  const preloadModals = preloadOnHover([preloadTransactionModal, preloadTransferModal]);

  const target = (
    <ActionIcon
      variant="subtle"
      color="white"
      size="xl"
      aria-label="Create"
      onFocus={preloadModals.onFocus}
      // Don't load the menu on focus because swapping in the loaded button drops focus
      onPointerEnter={() => {
        setRequested(true);
        preloadModals.onPointerEnter();
      }}
      onClick={() => {
        setRequested(true);
        setClicked(true);
      }}
    >
      <IconPlus />
    </ActionIcon>
  );

  if (!requested) {
    return target;
  }

  return (
    <Suspense fallback={target}>
      <CreateMenu {...props} target={target} defaultOpened={clicked} />
    </Suspense>
  );
}
