import { createServerFn } from "@tanstack/react-start";
import { subMonths } from "date-fns";
import { number, object, optional, pipe, safeInteger } from "valibot";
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
  .handler(async ({ data }) => {
    const months = data?.months;
    const vendors = await getPrisma()
      .orm.public.Transaction.with(
        (transactions) =>
          months !== undefined &&
          transactions.where(({ date }) =>
            date.gte(toISODateString(subMonths(new Date(), months))),
          ),
      )
      .select("vendor")
      .distinct("vendor")
      .orderBy(({ vendor }) => vendor.asc())
      .all();
    return pluck(vendors, "vendor");
  });
