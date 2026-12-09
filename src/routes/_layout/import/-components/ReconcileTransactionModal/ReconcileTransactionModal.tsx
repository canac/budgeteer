import { Button, Modal, Stack, Text } from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import { check, forward, object, pipe } from "valibot";
import type { UnreviewedTransaction } from "~/functions/getUnreviewedTransactions";
import { getCategoriesWithBalances } from "~/functions/getCategoriesWithBalances";
import { reconcileTransaction } from "~/functions/reconcileTransaction";
import { useCategorySplit } from "~/hooks/useCategorySplit";
import { useOpened } from "~/hooks/useOpened";
import { useServerFnData } from "~/hooks/useServerFnData";
import { activeCategories } from "~/lib/activeCategories";
import {
  CATEGORY_TOTAL_MISMATCH,
  categorySplitFields,
  splitTotalPennies,
} from "~/lib/categorySplit";
import { dollarsToPennies, penniesToDollars } from "~/lib/currencyConversion";
import { formatCurrency } from "~/lib/formatters";
import { ModalFooter } from "~/shared/ModalFooter/ModalFooter";

export interface ReconcileTransactionModalProps {
  onClose: () => void;
  onSave: () => void;
  transaction: UnreviewedTransaction;
}

export function ReconcileTransactionModal({
  onClose,
  onSave,
  transaction,
}: ReconcileTransactionModalProps) {
  const categories = useServerFnData(getCategoriesWithBalances) ?? [];
  const { close, modalProps } = useOpened({ onClose });

  const sign = transaction.amount < 0 ? -1 : 1;
  const totalPennies = Math.abs(transaction.amount);
  const totalDollars = penniesToDollars(totalPennies);
  const existingCategories = transaction.transaction?.transactionCategories ?? [];

  const formSchema = pipe(
    object(categorySplitFields),
    forward(
      check(
        (values) => splitTotalPennies(values.categoryAmounts) === totalPennies,
        CATEGORY_TOTAL_MISMATCH,
      ),
      ["categoryAmounts"],
    ),
  );

  const form = useForm({
    validateInputOnBlur: true,
    initialValues: {
      selectedCategoryIds: existingCategories.map((category) => category.categoryId),
      categoryAmounts: existingCategories.map((category) => ({
        categoryId: category.categoryId,
        amount: penniesToDollars(Math.abs(category.amount)),
      })),
    },
    validate: schemaResolver(formSchema, { sync: true }),
  });

  const { categorySelect, splitFields } = useCategorySplit({
    form,
    categories: activeCategories(categories, transaction.date.slice(0, 7)),
    total: totalDollars,
  });

  const handleSubmit = form.onSubmit(async (values) => {
    await reconcileTransaction({
      data: {
        id: transaction.id,
        categories: values.categoryAmounts.map(({ categoryId, amount }) => ({
          categoryId,
          amount: sign * dollarsToPennies(amount),
        })),
      },
    });
    close();
    onSave();
  });

  return (
    <Modal {...modalProps} title={<Text fw="bold">Reconcile Transaction</Text>}>
      <form onSubmit={handleSubmit}>
        <Stack>
          <Text size="sm">
            The bank now reports{" "}
            <Text span fw={700}>
              {formatCurrency(transaction.amount)}
            </Text>{" "}
            for this transaction. Reassign the category amounts to match the new total.
          </Text>
          {categorySelect}
          {splitFields}
          <ModalFooter>
            <Button type="submit" loading={form.submitting} disabled={!form.isValid()}>
              Reconcile
            </Button>
          </ModalFooter>
        </Stack>
      </form>
    </Modal>
  );
}
