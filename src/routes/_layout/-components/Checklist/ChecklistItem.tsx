import type { LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Checkbox, Group, Loader, Stack, Text } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";
import clsx from "clsx";
import { Clickable } from "~/shared/Clickable/Clickable";
import { MantineLink } from "~/shared/MantineLink/MantineLink";
import classes from "./Checklist.module.css";

interface ChecklistItemProps {
  done: boolean;
  /** Shows a spinner in place of the checkbox */
  loading?: boolean;
  label: string;
  detail: ReactNode;
  /** Makes the item a link */
  to?: LinkProps["to"];
  /** Makes the item a button, unless `to` is set */
  onClick?: () => void;
  /** Shown beside the item, outside of its click target */
  action?: ReactNode;
}

export function ChecklistItem({
  done,
  loading = false,
  label,
  detail,
  to,
  onClick,
  action,
}: ChecklistItemProps) {
  const content = (
    <>
      {loading ? (
        <Loader size={24} aria-label="Loading" />
      ) : (
        <Checkbox.Indicator checked={done} color="green" size="md" radius="xl" />
      )}
      <Stack gap={0} miw={0}>
        <Text fw={500} c={done ? "dimmed" : undefined} td={done ? "line-through" : undefined}>
          {label}
        </Text>
        <Text size="sm" c="dimmed">
          {detail}
        </Text>
      </Stack>
    </>
  );

  return (
    <Group wrap="nowrap" gap="md">
      {to ? (
        <MantineLink
          to={to}
          className={clsx(classes.item, classes.link)}
          c="inherit"
          underline="never"
        >
          {content}
          <IconExternalLink className={classes.linkIcon} />
        </MantineLink>
      ) : (
        <Clickable className={classes.item} onClick={onClick} aria-busy={loading}>
          {content}
        </Clickable>
      )}
      {action}
    </Group>
  );
}
