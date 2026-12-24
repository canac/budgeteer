import postgres, {
  type PostgresClient,
  type PostgresPoolOptions,
} from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "../prisma/contract.d.ts";
import contractJson from "../prisma/contract.json" with { type: "json" };

export type PrismaClient = PostgresClient<Contract>;

/** The queries that both the client and a transaction offer */
export type PrismaQueries = Pick<PrismaClient, "orm">;

/** The model collections, for typing functions that build part of a query */
export type Collections = PrismaClient["orm"]["public"];

const contract = contractFromJson<Contract>(contractJson);

export function createPrisma(
  url: string | undefined,
  poolOptions?: PostgresPoolOptions,
): PrismaClient {
  return postgres({ contract, url, poolOptions });
}
