import { Alert, Button, Group, Modal, Select, Stack, Text } from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import { endOfMonth, parseISO } from "date-fns";
import { object, parse, string } from "valibot";
import { settleMonth } from "~/functions/settleMonth";
import { useOpened } from "~/hooks/useOpened";
import { useSortedCategories } from "~/hooks/useSortedCategories";
import { useToday } from "~/hooks/useToday";
import { find } from "~/lib/collections";
import {
  amountSignClassname,
  formatCurrency,
  formatPastMonth,
  fullDateFormatter,
} from "~/lib/formatters";
import { toISOMonthString } from "~/lib/iso";
import { ModalFooter } from "~/shared/ModalFooter/ModalFooter";

const formSchema = object({
  destinationCategoryId: string("Destination is required"),
});

export interface SettleMonthModalProps {
  month: string;
  leftovers: Array<{ categoryId: string; name: string; balance: number }>;
  /** Categories that can receive the leftovers; balance is null for regular categories */
  destinations: Array<{ id: string; name: string; balance: number | null }>;
  /** The categories the month was already settled into */
  existingDestinationIds: string[];
  onClose: () => void;
  onSave: () => void;
}

export function SettleMonthModal({
  month,
  leftovers,
  destinations,
  existingDestinationIds,
  onClose,
  onSave,
}: SettleMonthModalProps) {
  const { close, modalProps } = useOpened({ onClose });

  const monthName = formatPastMonth(month, toISOMonthString(useToday()));
  const total = leftovers.reduce((sum, { balance }) => sum + balance, 0);

  const destinationOptions = useSortedCategories(destinations).map(({ id, name, balance }) => ({
    value: id,
    label: balance === null ? name : `${name} (${formatCurrency(balance)})`,
  }));

  const form = useForm({
    validateInputOnBlur: true,
    initialValues: { destinationCategoryId: existingDestinationIds[0] ?? null },
    validate: schemaResolver(formSchema, { sync: true }),
    transformValues: (values) => parse(formSchema, values),
  });

  const selectedId = form.values.destinationCategoryId ?? "";
  const destination = find(destinations, "id", selectedId);
  const updating = existingDestinationIds.includes(selectedId);
  const replacedNames = updating
    ? []
    : destinations.filter(({ id }) => existingDestinationIds.includes(id)).map(({ name }) => name);

  const handleSubmit = form.onSubmit(async ({ destinationCategoryId }) => {
    await settleMonth({ data: { month, destinationCategoryId } });
    close();
    onSave();
  });

  return (
    <Modal {...modalProps} title={<Text fw="bold">Settle {monthName}</Text>}>
      <form onSubmit={handleSubmit}>
        <Stack>
          <Stack gap={4}>
            {leftovers.map(({ categoryId, name, balance }) => (
              <Group key={categoryId} justify="space-between">
                <Text>{name}</Text>
                <Text className={amountSignClassname(balance)}>{formatCurrency(balance)}</Text>
              </Group>
            ))}
            <Group justify="space-between">
              <Text fw="bold">Total</Text>
              <Text fw="bold" className={amountSignClassname(total)}>
                {formatCurrency(total)}
              </Text>
            </Group>
          </Stack>
          <Select
            label="Destination"
            data={destinationOptions}
            key={form.key("destinationCategoryId")}
            {...form.getInputProps("destinationCategoryId")}
            required
            searchable
          />
          {destination && replacedNames.length > 0 && (
            <Alert color="yellow">
              Saving will settle {monthName} into {destination.name} instead of{" "}
              {replacedNames.join(", ")}.
            </Alert>
          )}
          <ModalFooter>
            <Text size="sm" c="dimmed">
              Date: {fullDateFormatter.format(endOfMonth(parseISO(month)))}
            </Text>
            <Button type="submit" loading={form.submitting} disabled={!form.isValid()}>
              {updating ? "Update" : "Save"}
            </Button>
          </ModalFooter>
        </Stack>
      </form>
    </Modal>
  );
}
