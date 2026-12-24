import { Button, Popover, Stack, Text, UnstyledButton } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconChevronDown } from "@tabler/icons-react";
import type { RuleDraft, RuleOutcome } from "~/lib/ruleLookup";
import { preloadOnHover } from "~/lib/preloadOnHover";
import { RuleBadges } from "~/routes/_layout/import/-components/RuleBadges/RuleBadges";
import { preloadRuleModal } from "~/routes/_layout/import/-components/RuleModal/DynamicRuleModal";
import { describeRule } from "./describeRule";
import classes from "./RulePill.module.css";

interface RulePillProps {
  outcome: RuleOutcome;
  rule: RuleDraft;
  onEdit: () => void;
}

/** A suggested outcome that opens an explanation of the rule behind it. */
export function RulePill({ outcome, rule, onEdit }: RulePillProps) {
  const [opened, { close, toggle }] = useDisclosure(false);
  const { matches, result } = describeRule(rule);

  const handleEdit = () => {
    close();
    onEdit();
  };

  return (
    <Popover
      opened={opened}
      onDismiss={close}
      position="bottom-end"
      width={300}
      shadow="md"
      withArrow
      trapFocus
    >
      <Popover.Target>
        <UnstyledButton
          className={classes.pill}
          {...preloadOnHover(preloadRuleModal)}
          onClick={toggle}
        >
          <RuleBadges outcome={outcome} rightSection={<IconChevronDown size={14} />} />
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          <Text size="sm">
            {matches} are <strong>{result}</strong>.
          </Text>
          <Button size="xs" onClick={handleEdit}>
            Edit rule
          </Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
