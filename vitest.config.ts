import transformImports from "@rolldown/plugin-transform-imports";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [transformImports({ "date-fns": { transform: "date-fns/{{member}}" } })],
  test: {
    globalSetup: ["./test/globalSetup.ts"],
    setupFiles: ["./test/testSetup.ts"],
    isolate: false,
    pool: "forks",
  },
  resolve: {
    tsconfigPaths: true,
  },
});
