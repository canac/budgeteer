import base from "@canac/oxc-config/oxlint";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [base],
  ignorePatterns: ["migrations/", "src/prisma/contract.d.ts", "src/routeTree.gen.ts"],
  plugins: ["react", "vitest"],
  rules: {
    "oxc/no-map-spread": "off",
    "react/todo": "error",
    "typescript/only-throw-error": [
      "error",
      {
        allow: [
          { from: "package", package: "@tanstack/router-core", name: "Redirect" },
          { from: "package", package: "@tanstack/router-core", name: "NotFoundError" },
        ],
      },
    ],
  },
  overrides: [
    {
      files: ["**/*.test.ts", "**/*.test.tsx"],
      rules: { "unicorn/consistent-function-scoping": "off" },
    },
  ],
  settings: {
    vitest: { typecheck: false },
  },
});
