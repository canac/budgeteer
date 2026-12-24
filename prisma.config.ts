import { defineConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";
import "./loadEnv.ts";

export default definePrismaConfig({
  orm: defineConfig({
    contract: "src/prisma/contract.prisma",
    db: { connection: process.env.DATABASE_URL! },
  }),
});
