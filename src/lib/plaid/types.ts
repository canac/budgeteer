import { array, boolean, nullish, number, object, string, type InferOutput } from "valibot";

export const plaidAccountSchema = object({
  account_id: string(),
  name: string(),
  type: string(),
});
export const plaidAccountsSchema = array(plaidAccountSchema);

export const plaidTransactionSchema = object({
  transaction_id: string(),
  account_id: string(),
  amount: number(),
  date: string(),
  authorized_date: nullish(string()),
  name: string(),
  merchant_name: nullish(string()),
  pending: boolean(),
});

export const plaidRemovedTransactionSchema = object({ transaction_id: string() });

export const plaidErrorSchema = object({ error_code: nullish(string()) });

export const linkTokenResponseSchema = object({ link_token: string() });

export const exchangeResponseSchema = object({
  access_token: string(),
  item_id: string(),
});

export const accountsResponseSchema = object({ accounts: plaidAccountsSchema });

export const syncResponseSchema = object({
  added: array(plaidTransactionSchema),
  modified: array(plaidTransactionSchema),
  removed: array(plaidRemovedTransactionSchema),
  next_cursor: string(),
  has_more: boolean(),
});

export type PlaidAccount = InferOutput<typeof plaidAccountSchema>;
export type PlaidTransaction = InferOutput<typeof plaidTransactionSchema>;
export type PlaidSyncPage = InferOutput<typeof syncResponseSchema>;
