import repl from "node:repl";
import "./loadEnv.ts";
import { getPrisma } from "./src/lib/prisma.ts";
import contract from "./src/prisma/contract.json" with { type: "json" };

const prisma = getPrisma();
const collections: Record<string, unknown> = prisma.orm.public;
const { context } = repl.start();

context.prisma = prisma;
// Expose each model at the top level, such as `await Category.all()`
for (const model of Object.keys(contract.domain.namespaces.public.models)) {
  context[model] = collections[model];
}
