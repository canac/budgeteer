import { AsyncLocalStorage } from "node:async_hooks";
import { createPrisma, type PrismaClient } from "./createPrisma.ts";

// Cloudflare Workers can't reuse a socket across requests, so give each request its own client
const requestPrisma = new AsyncLocalStorage<PrismaClient>();
let globalPrisma: PrismaClient | undefined;

/** Runs `callback` with a Prisma client scoped to the current request. */
export function withRequestPrisma<T>(connectionString: string, callback: () => T): T {
  return requestPrisma.run(createPrisma(connectionString), callback);
}

/** Returns the current client. */
export function getPrisma(): PrismaClient {
  const prisma = requestPrisma.getStore();
  if (prisma) {
    return prisma;
  }

  globalPrisma ??= createPrisma(process.env.DATABASE_URL);
  return globalPrisma;
}
