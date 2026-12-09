import {
  array,
  check,
  checkAsync,
  minLength,
  object,
  objectAsync,
  optional,
  pipe,
  pipeAsync,
  string,
} from "valibot";
import { getFirstMonth } from "~/functions/getFirstMonth";
import { pennies } from "~/lib/schemas";

const amountSchema = pipe(
  pennies(),
  check((value) => value !== 0, "Must not be zero"),
);

export const transactionEntries = {
  amount: amountSchema,
  vendor: pipe(string(), minLength(1)),
  description: optional(string()),
  date: pipeAsync(
    string(),
    checkAsync(async (value) => {
      const startDate = await getFirstMonth();
      return !startDate || value >= startDate;
    }, "Must not be before the first budget"),
  ),
  categories: pipe(array(object({ categoryId: string(), amount: amountSchema })), minLength(1)),
};

export function transactionTotalCheck<
  TInput extends { amount: number; categories: { amount: number }[] },
>() {
  return check<TInput, string>(
    (value) =>
      value.amount === value.categories.reduce((sum, category) => sum + category.amount, 0),
    "Amount must equal the sum of category amounts.",
  );
}

export const transactionSchema = pipeAsync(
  objectAsync(transactionEntries),
  transactionTotalCheck(),
);
