import type { KnipConfig } from "knip";

export default {
  entry: ["repl.ts"],
  ignoreBinaries: ["mise"],
  ignoreDependencies: ["tsrs"],
} satisfies KnipConfig;
