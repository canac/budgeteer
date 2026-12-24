import { Client, escapeIdentifier } from "pg";
import { createPrisma, type PrismaClient } from "~/lib/createPrisma.ts";
import { databaseUrl } from "./databaseUrl.ts";

const workerDatabase = `${process.env.TEST_TEMPLATE_DATABASE}_${process.env.VITEST_POOL_ID}`;

let prisma: PrismaClient | null = null;
let setupPromise: Promise<void> | null = null;

export function getPrisma(): PrismaClient {
  // Every worker has its own pool, and Postgres allows 100 connections in total by default
  prisma ??= createPrisma(databaseUrl(workerDatabase), { max: 4 });
  return prisma;
}

export function setupDatabase(): Promise<void> {
  setupPromise ??= (async () => {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      // Watch mode reruns reuse pool ids without rerunning global setup
      await client.query(
        `DROP DATABASE IF EXISTS ${escapeIdentifier(workerDatabase)} WITH (FORCE)`,
      );
      await client.query(
        `CREATE DATABASE ${escapeIdentifier(workerDatabase)} TEMPLATE ${escapeIdentifier(process.env.TEST_TEMPLATE_DATABASE!)}`,
      );
    } finally {
      await client.end();
    }
  })();
  return setupPromise;
}

export async function disconnectPrisma() {
  if (prisma) {
    await prisma.close();
    prisma = null;
  }
}

export async function resetDatabase() {
  const client = new Client({ connectionString: databaseUrl(workerDatabase) });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      "SELECT tablename::text FROM pg_tables WHERE schemaname = 'public'",
    );
    const tables = rows.map(({ tablename }) => escapeIdentifier(tablename)).join(", ");
    await client.query(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
  } finally {
    await client.end();
  }
}
