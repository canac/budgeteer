import { addMonths, parseISO } from "date-fns";
import type { PrismaQueries } from "~/lib/createPrisma";
import type { Move } from "~/lib/models";
import { pluck } from "~/lib/collections";
import { toISOMonthString } from "~/lib/iso";
import { orThrow } from "~/lib/orThrow";

export interface MoveLineInput {
  categoryId: string;
  /** YYYY-MM */
  month: string;
  amount: number;
  destination?: boolean;
}

interface MoveInput {
  /** The month whose leftovers the move takes, or null for a transfer */
  leftoversMonth: string | null;
  description?: string | null;
  lines: MoveLineInput[];
}

/** Throws unless the lines form a valid transfer or leftovers move. Every write goes through here. */
export function assertMoveShape(leftoversMonth: string | null, lines: MoveLineInput[]): void {
  const fail: (message: string) => never = (message) => {
    throw new Error(`Invalid ${leftoversMonth ? "leftovers move" : "transfer"}: ${message}`);
  };
  const destinations = lines.filter((line) => line.destination);
  const sources = lines.filter((line) => !line.destination);
  const destination = destinations[0];
  if (!destination || destinations.length > 1) {
    fail("needs exactly one destination line");
  }

  if (lines.reduce((sum, { amount }) => sum + amount, 0) !== 0) {
    fail("lines must sum to zero");
  }
  const sourceMonths = new Set(pluck(sources, "month"));
  const [sourceMonth] = sourceMonths;
  if (!sourceMonth || sourceMonths.size > 1) {
    fail("needs source lines that share one month");
  }

  if (leftoversMonth) {
    if (sourceMonth !== leftoversMonth) {
      fail(`sources must count toward ${leftoversMonth}`);
    }
    const nextMonth = toISOMonthString(addMonths(parseISO(leftoversMonth), 1));
    if (destination.month !== leftoversMonth && destination.month !== nextMonth) {
      fail(`destination must count toward ${leftoversMonth} or ${nextMonth}`);
    }
    return;
  }

  if (destination.month !== sourceMonth) {
    fail(`destination must count toward ${sourceMonth}`);
  }
  if (
    sources.length !== 1 ||
    destination.amount <= 0 ||
    sources[0]?.categoryId === destination.categoryId
  ) {
    fail("needs one source, a positive amount and two different categories");
  }
}

export function createMove(prisma: PrismaQueries, { lines, ...move }: MoveInput) {
  assertMoveShape(move.leftoversMonth, lines);
  return prisma.orm.public.Move.create({ ...move, lines: (line) => line.create(lines) });
}

/** Replaces a move's lines, and its description unless that is undefined */
export function updateMove(
  prisma: PrismaQueries,
  { id, leftoversMonth }: Pick<Move, "id" | "leftoversMonth">,
  { lines, description }: { lines: MoveLineInput[]; description?: string | null },
) {
  assertMoveShape(leftoversMonth, lines);
  return orThrow(
    prisma.orm.public.Move.where({ id }).updateFirst({
      description,
      lines: (line) => [line.deleteAll(), line.create(lines)],
    }),
  );
}
