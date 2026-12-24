import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { Client, escapeIdentifier, Pool } from "pg";
import "../loadEnv.ts";
import { databaseUrl } from "./databaseUrl.ts";

const execFileAsync = promisify(execFile);

async function dropDatabases(prefix: string) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query<{ datname: string }>(
    "SELECT datname::text FROM pg_database WHERE starts_with(datname, $1)",
    [prefix],
  );
  await Promise.all(
    rows.map(({ datname }) =>
      pool.query(`DROP DATABASE ${escapeIdentifier(datname)} WITH (FORCE)`),
    ),
  );
  await pool.end();
}

/** Builds a database from the contract for each worker to copy */
export async function setup() {
  const template = `budgeteer_test_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  process.env.TEST_TEMPLATE_DATABASE = template;

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE ${escapeIdentifier(template)}`);
  } finally {
    await client.end();
  }

  try {
    await execFileAsync("pnpm", [
      "prisma",
      "db",
      "init",
      "--db",
      databaseUrl(template),
      "--no-advance-ref",
    ]);
  } catch (error) {
    await dropDatabases(template);
    throw error;
  }

  return () => dropDatabases(template);
}
