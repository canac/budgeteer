import { all } from "@prisma/orm-postgres/orm-client";
import "./loadEnv.ts";
import { getPrisma } from "./src/lib/prisma.ts";

const prisma = getPrisma();

// Delete all existing data
await prisma.orm.public.TransactionCategory.where(all()).deleteAll();
await prisma.orm.public.Transaction.where(all()).deleteAll();
await prisma.orm.public.Move.where(all()).deleteAll();
await prisma.orm.public.BalanceAdjustment.where(all()).deleteAll();
await prisma.orm.public.Category.where(all()).deleteAll();
await prisma.orm.public.Budget.where(all()).deleteAll();

const emergencyFund = await prisma.orm.public.Category.create({
  name: "Emergency Fund",
  accumulating: true,
  flexible: false,
  sortOrder: 1,
  createdMonth: "2025-07",
});

const vacationFund = await prisma.orm.public.Category.create({
  name: "Vacation Fund",
  accumulating: true,
  flexible: true,
  sortOrder: 2,
  createdMonth: "2025-07",
});

const groceriesCategory = await prisma.orm.public.Category.create({
  name: "Groceries",
  sortOrder: 3,
  createdMonth: "2025-07",
});

const utilitiesCategory = await prisma.orm.public.Category.create({
  name: "Utilities",
  sortOrder: 4,
  createdMonth: "2025-07",
});

const entertainmentCategory = await prisma.orm.public.Category.create({
  name: "Entertainment",
  sortOrder: 5,
  createdMonth: "2025-07",
});

await prisma.orm.public.Budget.create({
  month: "2025-07",
  income: 500000,
  budgetCategories: (row) =>
    row.create([
      { categoryId: emergencyFund.id, budgetedAmount: 80000 },
      { categoryId: vacationFund.id, budgetedAmount: 50000 },
      { categoryId: groceriesCategory.id, budgetedAmount: 60000 },
      { categoryId: utilitiesCategory.id, budgetedAmount: 30000 },
      { categoryId: entertainmentCategory.id, budgetedAmount: 20000 },
    ]),
});

await prisma.orm.public.Budget.create({
  month: "2025-08",
  income: 500000,
  budgetCategories: (row) =>
    row.create([
      { categoryId: emergencyFund.id, budgetedAmount: 100000 },
      { categoryId: vacationFund.id, budgetedAmount: 25000 },
      { categoryId: groceriesCategory.id, budgetedAmount: 60000 },
      { categoryId: utilitiesCategory.id, budgetedAmount: 30000 },
      { categoryId: entertainmentCategory.id, budgetedAmount: 20000 },
    ]),
});

// Add transactions to categories
await prisma.orm.public.Transaction.create({
  amount: -15000,
  date: "2025-07-05",
  vendor: "Supermarket",
  description: "Weekly groceries",
  transactionCategories: (split) =>
    split.create({
      amount: -15000,
      categoryId: groceriesCategory.id,
    }),
});
await prisma.orm.public.Transaction.create({
  amount: -15000,
  date: "2025-08-05",
  vendor: "Supermarket",
  description: "Weekly groceries",
  transactionCategories: (split) =>
    split.create({
      amount: -15000,
      categoryId: groceriesCategory.id,
    }),
});
await prisma.orm.public.Transaction.create({
  amount: -8000,
  date: "2025-08-10",
  vendor: "Electric Company",
  description: "Monthly bill",
  transactionCategories: (split) =>
    split.create({
      amount: -8000,
      categoryId: utilitiesCategory.id,
    }),
});

// Add transactions to categories
await prisma.orm.public.Transaction.create({
  amount: -20000,
  date: "2025-07-15",
  vendor: "Car Repair",
  description: "Unexpected repair",
  transactionCategories: (split) =>
    split.create({
      amount: -20000,
      categoryId: emergencyFund.id,
    }),
});
await prisma.orm.public.Transaction.create({
  amount: -50000,
  date: "2025-08-20",
  vendor: "Travel Agency",
  description: "Vacation deposit",
  transactionCategories: (split) =>
    split.create({
      amount: -50000,
      categoryId: vacationFund.id,
    }),
});
await prisma.orm.public.Transaction.create({
  amount: -25000,
  date: "2025-08-22",
  vendor: "Costco",
  description: "Bulk shopping trip",
  transactionCategories: (split) =>
    split.create([
      {
        amount: -12000,
        categoryId: groceriesCategory.id,
      },
      {
        amount: -8000,
        categoryId: entertainmentCategory.id,
      },
      {
        amount: -5000,
        categoryId: utilitiesCategory.id,
      },
    ]),
});

await prisma.close();
