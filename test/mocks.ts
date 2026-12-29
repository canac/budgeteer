import type { CreateInput } from "@prisma/orm-postgres/orm-client";
import { faker } from "@faker-js/faker/locale/en";
import type { Contract } from "~/prisma/contract.d.ts";
import { getPrisma } from "./helpers";

type ModelName = keyof Contract["domain"]["namespaces"]["public"]["models"];
type Input<Model extends ModelName> = CreateInput<Contract, Model>;
/** Prisma's own type wants the foreign key even when the relation is given */
type LinkedInput<
  Model extends ModelName,
  Relation extends keyof Input<Model>,
  ForeignKey extends keyof Input<Model>,
> = Omit<Input<Model>, ForeignKey> & Required<Pick<Input<Model>, Relation>>;
type AmountRuleCreateInput = Input<"AmountRule">;
type AmountRuleSplitCreateInput = LinkedInput<
  "AmountRuleSplit",
  "amountRule" | "category",
  "amountRuleId" | "categoryId"
>;
type BalanceAdjustmentCreateInput = LinkedInput<"BalanceAdjustment", "category", "categoryId">;
type BudgetCategoryCreateInput = LinkedInput<
  "BudgetCategory",
  "category" | "budget",
  "categoryId" | "budgetId"
>;
type BudgetCreateInput = Input<"Budget">;
type CategoryCreateInput = Input<"Category">;
type ExternalAccountCreateInput = LinkedInput<"ExternalAccount", "connection", "connectionId">;
type ExternalConnectionCreateInput = Input<"ExternalConnection">;
type ExternalTransactionCreateInput = LinkedInput<"ExternalTransaction", "account", "accountId">;
type MoveCreateInput = Input<"Move">;
type TransactionCreateInput = Input<"Transaction">;
type VendorAliasCreateInput = Input<"VendorAlias">;
type VendorRuleCreateInput = Input<"VendorRule">;

type WithRequired<T, K extends keyof T> = Partial<T> & Required<Pick<T, K>>;

/** Links a relation to an existing row, such as `category: connect(categoryId)` */
export const connect =
  (id: string) =>
  <Link>(relation: { connect: (row: { id: string }) => Link }): Link =>
    relation.connect({ id });

const randomMonth = () => faker.date.recent({ days: 365 }).toISOString().slice(0, 7);
const randomDate = () => faker.date.recent({ days: 365 }).toISOString().slice(0, 10);

export const externalConnection = (
  fields?: Partial<ExternalConnectionCreateInput>,
): ExternalConnectionCreateInput => ({
  id: `item_${faker.string.nanoid()}`,
  accessToken: `access-sandbox-${faker.string.alphanumeric(32)}`,
  institution: faker.company.name(),
  ...fields,
});

export const externalAccount = (
  fields?: Partial<ExternalAccountCreateInput>,
): ExternalAccountCreateInput => ({
  id: `acc_${faker.string.nanoid()}`,
  name: faker.finance.accountName(),
  institution: faker.company.name(),
  connection: (relation) => relation.create(externalConnection()),
  ...fields,
});

export const externalTransaction = (
  fields?: Partial<ExternalTransactionCreateInput>,
): ExternalTransactionCreateInput => ({
  id: `txn_${faker.string.nanoid()}`,
  amount: -faker.number.int({ min: 100, max: 50000 }),
  date: randomDate(),
  vendor: faker.company.name().toUpperCase(),
  account: (relation) => relation.create(externalAccount()),
  ...fields,
});

export const budget = (fields?: Partial<BudgetCreateInput>): BudgetCreateInput => ({
  month: randomMonth(),
  income: faker.number.int({ min: 200000, max: 1000000 }),
  ...fields,
});

export const category = (fields?: Partial<CategoryCreateInput>): CategoryCreateInput => ({
  name: faker.commerce.department(),
  sortOrder: faker.number.int({ min: 1, max: 100 }),
  createdMonth: randomMonth(),
  ...fields,
});

export const budgetCategory = (
  fields: WithRequired<BudgetCategoryCreateInput, "category" | "budget">,
): BudgetCategoryCreateInput => ({
  budgetedAmount: faker.number.int({ min: 0, max: 100000 }),
  ...fields,
});

export const transaction = (fields?: Partial<TransactionCreateInput>): TransactionCreateInput => ({
  amount: -faker.number.int({ min: 100, max: 50000 }),
  date: randomDate(),
  vendor: faker.company.name(),
  ...fields,
});

export const move = (fields: WithRequired<MoveCreateInput, "lines">): MoveCreateInput => fields;

export const balanceAdjustment = (
  fields: WithRequired<BalanceAdjustmentCreateInput, "category">,
): BalanceAdjustmentCreateInput => ({
  amount: faker.number.int({ min: 100, max: 50000 }),
  month: randomMonth(),
  ...fields,
});

export const vendorAlias = (fields?: Partial<VendorAliasCreateInput>): VendorAliasCreateInput => ({
  externalVendor: faker.company.name().toUpperCase(),
  vendor: faker.company.name(),
  ...fields,
});

export const vendorRule = (fields?: Partial<VendorRuleCreateInput>): VendorRuleCreateInput => ({
  externalVendor: faker.company.name().toUpperCase(),
  ...fields,
});

export const amountRule = (fields?: Partial<AmountRuleCreateInput>): AmountRuleCreateInput => ({
  externalVendor: faker.company.name().toUpperCase(),
  amount: -faker.number.int({ min: 100, max: 50000 }),
  ...fields,
});

export const amountRuleSplit = (
  fields: WithRequired<AmountRuleSplitCreateInput, "amountRule" | "category">,
): AmountRuleSplitCreateInput => ({
  amount: -faker.number.int({ min: 100, max: 50000 }),
  ...fields,
});

export const createExternalConnection = (...args: Parameters<typeof externalConnection>) =>
  getPrisma().orm.public.ExternalConnection.create(externalConnection(...args));

export const createExternalAccount = (...args: Parameters<typeof externalAccount>) =>
  getPrisma().orm.public.ExternalAccount.create(externalAccount(...args));

export const createExternalTransaction = (...args: Parameters<typeof externalTransaction>) =>
  getPrisma().orm.public.ExternalTransaction.create(externalTransaction(...args));

export const createBudget = (...args: Parameters<typeof budget>) =>
  getPrisma().orm.public.Budget.create(budget(...args));

export const createCategory = (...args: Parameters<typeof category>) =>
  getPrisma().orm.public.Category.create(category(...args));

export const createTransaction = (...args: Parameters<typeof transaction>) =>
  getPrisma().orm.public.Transaction.create(transaction(...args));

export const createMove = (...args: Parameters<typeof move>) =>
  getPrisma().orm.public.Move.create(move(...args));

export const createBalanceAdjustment = (...args: Parameters<typeof balanceAdjustment>) =>
  getPrisma().orm.public.BalanceAdjustment.create(balanceAdjustment(...args));

export const createVendorAlias = (...args: Parameters<typeof vendorAlias>) =>
  getPrisma().orm.public.VendorAlias.create(vendorAlias(...args));

export const createVendorRule = (...args: Parameters<typeof vendorRule>) =>
  getPrisma().orm.public.VendorRule.create(vendorRule(...args));

export const createBudgetCategory = (...args: Parameters<typeof budgetCategory>) =>
  getPrisma().orm.public.BudgetCategory.create(budgetCategory(...args));

export const createAmountRule = (...args: Parameters<typeof amountRule>) =>
  getPrisma().orm.public.AmountRule.create(amountRule(...args));

export const createAmountRuleSplit = (...args: Parameters<typeof amountRuleSplit>) =>
  getPrisma().orm.public.AmountRuleSplit.create(amountRuleSplit(...args));
