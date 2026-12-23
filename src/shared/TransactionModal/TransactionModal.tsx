import {
  Alert,
  Autocomplete,
  Button,
  Fieldset,
  Group,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
} from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import { useState } from "react";
import { extractErrorMessage } from "src/lib/error";
import { boolean, check, forward, minLength, object, parse, pipe, string } from "valibot";
import { createTransaction } from "~/functions/createTransaction";
import { editTransaction } from "~/functions/editTransaction";
import { getCategoriesWithBalances } from "~/functions/getCategoriesWithBalances";
import { getFirstMonth } from "~/functions/getFirstMonth";
import { getVendors } from "~/functions/getVendors";
import { useCategorySplit } from "~/hooks/useCategorySplit";
import { useConfirmDelete } from "~/hooks/useConfirmDelete";
import { useOpened } from "~/hooks/useOpened";
import { useServerFnData } from "~/hooks/useServerFnData";
import { useToday } from "~/hooks/useToday";
import { activeCategories } from "~/lib/activeCategories";
import {
  CATEGORY_TOTAL_MISMATCH,
  categorySplitFields,
  splitTotalPennies,
} from "~/lib/categorySplit";
import { pluck } from "~/lib/collections";
import { dollarsToPennies, penniesToDollars } from "~/lib/currencyConversion";
import { toISODateString, toISOMonthString } from "~/lib/iso";
import { preloadOnHover } from "~/lib/preloadOnHover";
import { dollars } from "~/lib/schemas";
import {
  DynamicDeleteTransactionModal,
  preloadDeleteTransactionModal,
} from "~/shared/DeleteTransactionModal/DynamicDeleteTransactionModal";
import { ModalFooter } from "~/shared/ModalFooter/ModalFooter";

interface EditTransaction {
  id: string;
  amount: number;
  vendor: string;
  description: string | null;
  date: string;
  externalId: string | null;
  transactionCategories: Array<{
    id: string;
    amount: number;
  }>;
}

export interface TransactionModalProps {
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => Promise<void>;
  editingTransaction?: EditTransaction;
  initialCategoryId?: string;
  readOnlyReason?: string;
}

const formSchema = pipe(
  object({
    amount: dollars(),
    vendor: pipe(string(), minLength(1, "Vendor is required")),
    description: string(),
    date: string("Date is required"),
    isIncome: boolean(),
    ...categorySplitFields,
  }),
  forward(
    check(
      (values) => splitTotalPennies(values.categoryAmounts) === dollarsToPennies(values.amount),
      CATEGORY_TOTAL_MISMATCH,
    ),
    ["categoryAmounts"],
  ),
);

export function TransactionModal({
  onClose,
  onSave,
  onDelete,
  editingTransaction,
  initialCategoryId,
  readOnlyReason,
}: TransactionModalProps) {
  const vendors = useServerFnData(getVendors) ?? [];
  const categories = useServerFnData(getCategoriesWithBalances) ?? [];
  const firstMonth = useServerFnData(getFirstMonth);
  const { close, modalProps } = useOpened({ onClose });
  const deletion = useConfirmDelete({ close, onDelete });
  const today = useToday();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isEditing = !!editingTransaction;
  const external = !!editingTransaction?.externalId;

  const form = useForm({
    validateInputOnBlur: true,
    initialValues: isEditing
      ? {
          amount: penniesToDollars(Math.abs(editingTransaction.amount)),
          vendor: editingTransaction.vendor,
          description: editingTransaction.description ?? "",
          date: editingTransaction.date,
          isIncome: editingTransaction.amount > 0,
          selectedCategoryIds: pluck(editingTransaction.transactionCategories, "id"),
          categoryAmounts: editingTransaction.transactionCategories.map((category) => ({
            categoryId: category.id,
            amount: penniesToDollars(Math.abs(category.amount)),
          })),
        }
      : {
          amount: 0,
          vendor: "",
          description: "",
          date: toISODateString(today),
          isIncome: false,
          selectedCategoryIds: initialCategoryId ? [initialCategoryId] : [],
          categoryAmounts: initialCategoryId ? [{ categoryId: initialCategoryId, amount: 0 }] : [],
        },
    validate: schemaResolver(formSchema, { sync: true }),
    transformValues: (values) => parse(formSchema, values),
  });

  const { selectedCategoryIds, amount, date } = form.getValues();

  const categoryMonth = date.length >= 7 ? date.slice(0, 7) : toISOMonthString(today);
  const { categorySelect, splitFields } = useCategorySplit({
    form,
    categories: activeCategories(categories, categoryMonth),
    total: amount,
  });

  form.watch("amount", ({ value }) => {
    if (selectedCategoryIds.length === 1 && value > 0) {
      form.setFieldValue("categoryAmounts", [
        { categoryId: selectedCategoryIds[0]!, amount: value },
      ]);
    }
  });

  const handleSubmit = form.onSubmit(async (values) => {
    const sign = values.isIncome ? 1 : -1;
    const transaction = {
      amount: sign * dollarsToPennies(values.amount),
      vendor: values.vendor,
      description: values.description || undefined,
      date: values.date,
      categories: values.categoryAmounts.map((categoryAmount) => ({
        ...categoryAmount,
        amount: sign * dollarsToPennies(categoryAmount.amount),
      })),
    };

    try {
      if (isEditing) {
        await editTransaction({
          data: {
            id: editingTransaction.id,
            ...transaction,
          },
        });
      } else {
        await createTransaction({
          data: transaction,
        });
      }
    } catch (error) {
      setErrorMessage(extractErrorMessage(error));
      return;
    }

    form.reset();
    close();
    onSave();
  });

  return (
    <Modal
      {...modalProps}
      {...deletion.modalProps}
      title={
        <Text fw="bold">
          {readOnlyReason ? "Transaction" : isEditing ? "Edit Transaction" : "New Transaction"}
        </Text>
      }
    >
      <form onSubmit={handleSubmit}>
        <Stack>
          {readOnlyReason && <Alert>{readOnlyReason}</Alert>}
          <Fieldset variant="unstyled" disabled={!!readOnlyReason}>
            <Stack>
              <Group align="flex-end" wrap="nowrap">
                <NumberInput
                  label="Amount"
                  key={form.key("amount")}
                  {...form.getInputProps("amount")}
                  min={0}
                  required
                  disabled={external}
                  style={{ flex: 1 }}
                />
                <Switch
                  label="Income"
                  key={form.key("isIncome")}
                  {...form.getInputProps("isIncome", { type: "checkbox" })}
                  disabled={external}
                  mb={8}
                />
              </Group>
              <Autocomplete
                label="Vendor"
                key={form.key("vendor")}
                {...form.getInputProps("vendor")}
                data={vendors}
                required
              />
              <TextInput
                label="Description"
                key={form.key("description")}
                {...form.getInputProps("description")}
              />
              <TextInput
                type="date"
                label="Date"
                key={form.key("date")}
                {...form.getInputProps("date")}
                required
                disabled={external}
                min={firstMonth ?? undefined}
              />
              {categorySelect}
              {splitFields}
            </Stack>
          </Fieldset>
          {errorMessage !== null && <Alert color="red">{errorMessage}</Alert>}
          <ModalFooter>
            {isEditing && onDelete && (
              <Button
                color="red"
                {...preloadOnHover(preloadDeleteTransactionModal)}
                onClick={deletion.confirm}
              >
                Delete
              </Button>
            )}
            {!readOnlyReason && (
              <Button type="submit" loading={form.submitting} disabled={!form.isValid()}>
                {isEditing ? "Update" : "Save"}
              </Button>
            )}
          </ModalFooter>
        </Stack>
      </form>
      {editingTransaction && deletion.confirming && (
        <DynamicDeleteTransactionModal
          onClose={deletion.cancel}
          item={{
            kind: "transaction",
            id: editingTransaction.id,
            label: editingTransaction.vendor,
            date: editingTransaction.date,
          }}
          onDelete={deletion.handleDelete}
        />
      )}
    </Modal>
  );
}
