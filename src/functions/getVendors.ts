import { createServerFn } from "@tanstack/react-start";
import { subMonths } from "date-fns";
import { number, object, optional, pipe, safeInteger } from "valibot";
import { requireAuth } from "~/lib/authMiddleware";
import { pluck } from "~/lib/collections";
import { toISODateString } from "~/lib/iso";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = optional(
  object({
    months: optional(pipe(number(), safeInteger())),
  }),
);

export const getVendors = createServerFn()
  .validator(validate(inputSchema))
  .middleware([requireAuth])
  .handler(async ({ data }) => {
    const months = data?.months;
    const vendors = await getPrisma().transaction.findMany({
      where: {
        date:
          months === undefined
            ? undefined
            : { gte: toISODateString(subMonths(new Date(), months)) },
        type: "TRANSACTION",
      },
      select: {
        vendor: true,
      },
      distinct: ["vendor"],
      orderBy: {
        vendor: "asc",
      },
    });
    return pluck(vendors, "vendor");
  });
