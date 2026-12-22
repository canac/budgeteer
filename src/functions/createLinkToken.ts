import { createServerFn } from "@tanstack/react-start";
import { PlaidClient } from "~/lib/plaid/client";

export const createLinkToken = createServerFn({ method: "POST" }).handler(() =>
  new PlaidClient().createLinkToken(),
);
