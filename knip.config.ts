import type { KnipConfig } from "knip";

export default {
  entry: ["repl.ts", "migrations/app/*/migration.ts"],
  ignoreBinaries: ["mise"],
  ignoreDependencies: ["tsrs"],
} satisfies KnipConfig;
