import { cloudflare } from "@cloudflare/vite-plugin";
import transformImports from "@rolldown/plugin-transform-imports";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import "./loadEnv.ts";

if (process.env.DATABASE_URL) {
  const localDatabaseUrl = new URL(process.env.DATABASE_URL);
  // Local Hyperdrive rejects URLs without a password or port
  localDatabaseUrl.password ||= "local";
  localDatabaseUrl.port ||= "5432";
  process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??=
    localDatabaseUrl.toString();
}

const tablerImports = transformImports({
  "@tabler/icons-react": {
    transform: "@tabler/icons-react/dist/esm/icons/{{member}}.mjs",
  },
});
const { transform } = tablerImports;
const tablerImportsPlugin = {
  ...tablerImports,
  apply: "build" as const,
  // The default id filter rejects TanStack Router's split route modules like `route.tsx?tsr-split=component`
  transform:
    typeof transform === "object" && transform.filter && !Array.isArray(transform.filter)
      ? { ...transform, filter: { ...transform.filter, id: /\.[jt]sx?(?:\?.*)?$/ } }
      : transform,
};

export default defineConfig({
  server: {
    port: Number(process.env.PORT) || 3000,
  },
  build: {
    sourcemap: true,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    tablerImportsPlugin,
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    react(),
  ],
});
