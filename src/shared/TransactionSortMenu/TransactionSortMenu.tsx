import { Button, Menu } from "@mantine/core";
import { IconArrowsSort, IconCheck } from "@tabler/icons-react";
import { type TransactionSort, transactionSorts } from "~/lib/transactionSort";

const sortLabels: Record<TransactionSort, string> = { date: "Date", amount: "Amount" };

interface TransactionSortMenuProps {
  value: TransactionSort;
  onChange: (sort: TransactionSort) => void;
}

export function TransactionSortMenu({ value, onChange }: TransactionSortMenuProps) {
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <Button
          variant="subtle"
          size="compact-md"
          leftSection={<IconArrowsSort size={18} />}
          aria-label={`Sort by ${sortLabels[value].toLowerCase()}`}
        >
          {sortLabels[value]}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Sort by</Menu.Label>
        {transactionSorts.map((option) => (
          <Menu.Item
            key={option}
            rightSection={value === option ? <IconCheck size={14} /> : null}
            onClick={() => onChange(option)}
          >
            {sortLabels[option]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
