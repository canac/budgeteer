import { createServerFn } from "@tanstack/react-start";
import { importAllTransactions } from "~/lib/plaid/importAll";

export const importTransactions = createServerFn({ method: "POST" }).handler(() =>
  importAllTransactions(),
);
