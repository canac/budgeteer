import base from "@canac/oxc-config/oxfmt";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...base,
  ignorePatterns: [
    "migrations/",
    "src/prisma/contract.d.ts",
    "src/prisma/contract.json",
    "src/routeTree.gen.ts",
    "worker-configuration.d.ts",
  ],
});
