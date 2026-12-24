import { or } from "@prisma/orm-postgres/orm-client";
import { getPrisma } from "./prisma";

type ValidationResult = { valid: true } | { valid: false; message: string };

const valid = (): ValidationResult => ({ valid: true });
const invalid = (message: string): ValidationResult => ({ valid: false, message });

const firstInvalid = (results: Array<ValidationResult>) =>
  results.find((result) => !result.valid) ?? valid();

/** Throw an error if the result is not valid */
export const ensureValid = (result: ValidationResult): void => {
  if (!result.valid) {
    throw new Error(result.message);
  }
};

export async function validateCategoryDeletion(
  categoryId: string,
  month: string,
): Promise<ValidationResult> {
  const prisma = getPrisma();
  const results = await Promise.all([
    prisma.orm.public.TransactionCategory.where({ categoryId })
      .where((split) => split.transaction.some(({ date }) => date.gte(month)))
      .select("id")
      .first()
      .then((transaction) =>
        transaction
          ? invalid("Cannot delete categories with transactions in the current or future months")
          : valid(),
      ),
    prisma.orm.public.MoveLine.where({ categoryId })
      .where((row) => row.month.gte(month))
      .select("id")
      .first()
      .then((line) =>
        line
          ? invalid("Cannot delete categories with transfers in the current or future months")
          : valid(),
      ),
    prisma.orm.public.BalanceAdjustment.where({ categoryId })
      .where((row) => row.month.gte(month))
      .select("id")
      .first()
      .then((adjustment) =>
        adjustment
          ? invalid(
              "Cannot delete categories with balance adjustments in the current or future months",
            )
          : valid(),
      ),
    prisma.orm.public.VendorRule.where({ categoryId })
      .select("externalVendor")
      .first()
      .then((rule) =>
        rule ? invalid("Cannot delete categories used by an import rule") : valid(),
      ),
    prisma.orm.public.AmountRuleSplit.where({ categoryId })
      .select("id")
      .first()
      .then((split) =>
        split ? invalid("Cannot delete categories used by an import rule") : valid(),
      ),
  ]);
  return firstInvalid(results);
}

export async function validateTransactionDate(
  date: string,
  categoryIds: string[],
): Promise<ValidationResult> {
  const transactionMonth = date.slice(0, 7);
  const invalidCategory = await getPrisma()
    .orm.public.Category.where(({ id }) => id.in(categoryIds))
    .where(({ createdMonth, deletedMonth }) =>
      or(createdMonth.gt(transactionMonth), deletedMonth.lte(transactionMonth)),
    )
    .select("id")
    .first();
  return invalidCategory
    ? invalid(
        "Cannot create transaction: it has categories that don't exist at the transaction date",
      )
    : valid();
}
