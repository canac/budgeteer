import { parseISO } from "date-fns";
import {
  decimal,
  getDotPath,
  gtValue,
  integer,
  maxValue,
  minValue,
  number,
  optional,
  pipe,
  regex,
  safeParseAsync,
  string,
  transform,
  union,
  type GenericSchema,
  type GenericSchemaAsync,
  type InferInput,
  type InferOutput,
} from "valibot";

export function monthString() {
  return pipe(string(), regex(/^\d{4}-\d{2}$/));
}

export function monthDate() {
  return pipe(monthString(), transform(parseISO));
}

/** A whole number of pennies that fits in a Postgres `Int` column. */
export function pennies() {
  return pipe(number(), integer(), minValue(-(2 ** 31)), maxValue(2 ** 31 - 1));
}

/**
 * A positive dollar amount from an Mantine `NumberInput`, which reports string values blur.
 */
export function dollars() {
  return pipe(
    union([number(), pipe(string(), decimal(), transform(Number))], "Amount is required"),
    gtValue(0, "Amount must be greater than zero"),
  );
}

/** A 1-based pagination page number. */
export function page() {
  return optional(pipe(number(), integer(), minValue(1)), 1);
}

/** A pagination page size. */
export function pageSize() {
  return pipe(number(), integer(), minValue(1), maxValue(200));
}

/**
 * Wrap a schema as a server function validator that throws only the issue message to keep the
 * input out of TanStack Start errors.
 */
export function validate<TSchema extends GenericSchema | GenericSchemaAsync>(schema: TSchema) {
  return async (input: InferInput<TSchema>): Promise<InferOutput<TSchema>> => {
    const result = await safeParseAsync(schema, input);
    if (!result.success) {
      throw new Error(
        result.issues
          .map((issue) => {
            const path = getDotPath(issue);
            return path ? `${path}: ${issue.message}` : issue.message;
          })
          .join("\n"),
      );
    }
    return result.output;
  };
}
