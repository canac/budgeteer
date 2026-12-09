import {
  Autocomplete,
  Button,
  Checkbox,
  Group,
  Modal,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import clsx from "clsx";
import { parseISO } from "date-fns";
import { useCallback } from "react";
import { boolean, check, forward, minLength, object, picklist, pipe, string } from "valibot";
import type { UnreviewedTransaction } from "~/functions/getUnreviewedTransactions";
import type { RuleScope } from "~/lib/saveRule";
import { getCategoriesWithBalances } from "~/functions/getCategoriesWithBalances";
import { getVendorCategorySuggestions } from "~/functions/getVendorCategorySuggestions";
import { getVendors } from "~/functions/getVendors";
import { reviewTransaction } from "~/functions/reviewTransaction";
import { useCategorySplit } from "~/hooks/useCategorySplit";
import { useOpened } from "~/hooks/useOpened";
import { useServerFnData } from "~/hooks/useServerFnData";
import { activeCategories } from "~/lib/activeCategories";
import {
  CATEGORY_TOTAL_MISMATCH,
  categorySplitFields,
  splitTotalPennies,
} from "~/lib/categorySplit";
import { pluck } from "~/lib/collections";
import { dollarsToPennies, penniesToDollars } from "~/lib/currencyConversion";
import { formatSignedCurrency, fullDateFormatter } from "~/lib/formatters";
import { ModalFooter } from "~/shared/ModalFooter/ModalFooter";

export interface ReviewTransactionModalProps {
  onClose: () => void;
  onSave: () => void;
  transaction: UnreviewedTransaction;
}

type Outcome = "categorize" | "dismiss";

export function ReviewTransactionModal({
  onClose,
  onSave,
  transaction,
}: ReviewTransactionModalProps) {
  const categories = useServerFnData(getCategoriesWithBalances) ?? [];
  const vendors = useServerFnData(getVendors) ?? [];
  const { close, modalProps } = useOpened({ onClose });

  const { suggestion } = transaction;
  const vendor = suggestion?.vendorAlias ?? transaction.vendor;
  const availableCategories = activeCategories(categories, transaction.date);
  const loadSuggestions = useCallback(
    ({ signal }: { signal: AbortSignal }) =>
      getVendorCategorySuggestions({ data: { vendor }, signal }),
    [vendor],
  );
  const availableCategoryIds = pluck(availableCategories, "id");
  const suggestions = useServerFnData(loadSuggestions)?.filter(({ categoryId }) =>
    availableCategoryIds.includes(categoryId),
  );

  const sign = transaction.amount < 0 ? -1 : 1;
  const totalPennies = Math.abs(transaction.amount);
  const totalDollars = penniesToDollars(totalPennies);
  const suggested = suggestion?.outcome;

  const initialOutcome: Outcome = suggested?.type ?? "categorize";
  const suggestedSplits = suggested?.type === "categorize" ? suggested.splits : [];
  const suggestedCategoryIds = suggestedSplits.map(({ category }) => category.id);
  const suggestedRemember = !suggestion || suggested !== null;

  const formSchema = pipe(
    object({
      outcome: picklist(["categorize", "dismiss"]),
      vendor: pipe(string(), minLength(1, "Vendor is required")),
      description: string(),
      ...categorySplitFields,
      updateAlias: boolean(),
      remember: boolean(),
      amountOnly: boolean(),
    }),
    forward(
      check(
        (values) =>
          values.outcome === "dismiss" ||
          splitTotalPennies(values.categoryAmounts) === totalPennies,
        CATEGORY_TOTAL_MISMATCH,
      ),
      ["categoryAmounts"],
    ),
  );

  const validateCategorize = schemaResolver(formSchema, { sync: true });

  const form = useForm({
    validateInputOnBlur: true,
    initialValues: {
      outcome: initialOutcome,
      vendor,
      description: "",
      selectedCategoryIds: suggestedCategoryIds,
      categoryAmounts: suggestedSplits.map(({ category, amount }) => ({
        categoryId: category.id,
        amount: penniesToDollars(Math.abs(amount)),
      })),
      updateAlias: true,
      remember: suggestedRemember,
      amountOnly: suggestion?.amountRule ?? false,
    },
    validate: (values) => {
      if (values.outcome !== "dismiss") {
        return validateCategorize(values);
      }
      if (values.updateAlias && !values.vendor.trim()) {
        return { vendor: "Vendor is required" };
      }
      return {};
    },
  });

  const { categorySelect, splitFields } = useCategorySplit({
    form,
    categories: availableCategories,
    total: totalDollars,
    suggestions,
  });

  const matchesSuggestedCategories = (categoryIds: string[]) =>
    categoryIds.length === suggestedCategoryIds.length &&
    categoryIds.every((id) => suggestedCategoryIds.includes(id));

  form.watch("selectedCategoryIds", ({ value }) => {
    if (suggestedCategoryIds.length > 0) {
      form.setFieldValue("remember", matchesSuggestedCategories(value) && suggestedRemember);
    }
  });

  const handleSubmit = form.onSubmit(async (values) => {
    const updateAlias = values.updateAlias && values.vendor !== vendor;
    const ruleScope: RuleScope = values.remember
      ? values.amountOnly
        ? "amount"
        : "vendor"
      : "none";

    await reviewTransaction({
      data: {
        id: transaction.id,
        ruleScope,
        decision:
          values.outcome === "dismiss"
            ? {
                type: "dismiss",
                vendorAlias: updateAlias ? values.vendor.trim() : undefined,
              }
            : {
                type: "accept",
                vendor: values.vendor.trim(),
                description: values.description.trim() || undefined,
                updateAlias,
                splits: values.categoryAmounts.map(({ categoryId, amount }) => ({
                  categoryId,
                  amount: sign * dollarsToPennies(amount),
                })),
              },
      },
    });
    close();
    onSave();
  });

  const {
    outcome,
    vendor: vendorInput,
    selectedCategoryIds,
    remember,
    updateAlias,
  } = form.getValues();
  const vendorChanged = vendorInput !== vendor;
  const dismissing = outcome === "dismiss";
  const splitAcrossCategories = !dismissing && selectedCategoryIds.length > 1;

  return (
    <Modal {...modalProps} title={<Text fw="bold">Review Transaction</Text>}>
      <form onSubmit={handleSubmit}>
        <Stack>
          <div>
            <Text fw="bold">{vendor}</Text>
            <Group justify="space-between" wrap="nowrap">
              <Text c="dimmed">{fullDateFormatter.format(parseISO(transaction.date))}</Text>
              <Text
                className={clsx({ positive: transaction.amount >= 0 })}
                style={{ whiteSpace: "nowrap" }}
              >
                {formatSignedCurrency(transaction.amount)}
              </Text>
            </Group>
          </div>
          <TextInput label="Bank Vendor" value={transaction.vendor} disabled />
          <SegmentedControl
            fullWidth
            data={[
              { label: "Categorize", value: "categorize" },
              { label: "Dismiss", value: "dismiss" },
            ]}
            key={form.key("outcome")}
            {...form.getInputProps("outcome")}
            onChange={(value) => {
              const chosen: Outcome = value === "dismiss" ? "dismiss" : "categorize";
              const remembered = form.getValues().remember;
              form.setFieldValue("outcome", chosen);

              if (remembered) {
                return;
              }

              let keepSuggestion: boolean;
              if (chosen !== initialOutcome) {
                keepSuggestion = false;
              } else if (chosen === "dismiss" || suggestedCategoryIds.length === 0) {
                keepSuggestion = true;
              } else {
                keepSuggestion = matchesSuggestedCategories(form.getValues().selectedCategoryIds);
              }
              form.setFieldValue("remember", keepSuggestion && suggestedRemember);
            }}
          />
          <Stack gap="xs">
            <Autocomplete
              label="Vendor"
              required={!dismissing || updateAlias}
              key={form.key("vendor")}
              {...form.getInputProps("vendor")}
              data={vendors}
            />
            <Checkbox
              label="Remember this vendor rename"
              key={form.key("updateAlias")}
              {...form.getInputProps("updateAlias", { type: "checkbox" })}
              checked={updateAlias && vendorChanged}
              disabled={!vendorChanged}
            />
          </Stack>
          {!dismissing && (
            <>
              <TextInput
                label="Description"
                key={form.key("description")}
                {...form.getInputProps("description")}
              />
              {categorySelect}
            </>
          )}
          <Stack gap="xs">
            <Checkbox
              label={
                dismissing
                  ? "Remember this dismissal"
                  : splitAcrossCategories
                    ? "Remember this category split"
                    : "Remember this category"
              }
              key={form.key("remember")}
              {...form.getInputProps("remember", { type: "checkbox" })}
            />
            {remember && !splitAcrossCategories && (
              <Checkbox
                ml="lg"
                label={`Only for ${formatSignedCurrency(transaction.amount)}`}
                key={form.key("amountOnly")}
                {...form.getInputProps("amountOnly", { type: "checkbox" })}
              />
            )}
          </Stack>
          {!dismissing && splitFields}
          <ModalFooter>
            <Button
              type="submit"
              color={dismissing ? "red" : undefined}
              loading={form.submitting}
              disabled={!form.isValid()}
            >
              {dismissing ? "Dismiss" : "Accept"}
            </Button>
          </ModalFooter>
        </Stack>
      </form>
    </Modal>
  );
}
