import { Button, Modal, Stack, Text } from "@mantine/core";
import { parseISO } from "date-fns";
import type { ActivityRow } from "~/lib/activityRows";
import { deleteBalanceAdjustment } from "~/functions/deleteBalanceAdjustment";
import { deleteMove } from "~/functions/deleteMove";
import { deleteTransaction } from "~/functions/deleteTransaction";
import { useOpened } from "~/hooks/useOpened";
import { fullDateFormatter } from "~/lib/formatters";
import { ModalFooter } from "~/shared/ModalFooter/ModalFooter";

export interface DeleteTransactionModalProps {
  onClose: () => void;
  item: {
    kind: ActivityRow["kind"];
    id: string;
    /** The vendor, or the type of activity */
    label: string;
    date: string;
  };
  onDelete: () => Promise<void>;
}

const deleteItem = {
  transaction: (id: string) => deleteTransaction({ data: { transactionId: id } }),
  move: (id: string) => deleteMove({ data: { id } }),
  adjustment: (id: string) => deleteBalanceAdjustment({ data: { id } }),
};

export function DeleteTransactionModal({ onClose, item, onDelete }: DeleteTransactionModalProps) {
  const { close, modalProps } = useOpened({ onClose });

  const handleDeleteConfirm = async () => {
    await deleteItem[item.kind](item.id);
    close();
    await onDelete();
  };

  return (
    <Modal {...modalProps} title={<Text fw="bold">Delete Transaction</Text>}>
      <Stack>
        <Text>
          {`Are you sure you want to delete ${item.kind === "transaction" ? "the transaction at" : "the"} "${item.label}" on ${fullDateFormatter.format(parseISO(item.date))}?`}
        </Text>
        <ModalFooter>
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <Button color="red" onClick={handleDeleteConfirm}>
            Delete
          </Button>
        </ModalFooter>
      </Stack>
    </Modal>
  );
}
