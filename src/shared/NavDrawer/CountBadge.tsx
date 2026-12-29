import { Badge } from "@mantine/core";

interface CountBadgeProps {
  count: number;
}

/** Hidden when the count is zero */
export function CountBadge({ count }: CountBadgeProps) {
  if (count === 0) {
    return null;
  }

  return (
    <Badge color="red" size="sm" radius="xl">
      {count > 99 ? "99+" : count}
    </Badge>
  );
}
