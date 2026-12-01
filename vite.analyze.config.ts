import { bundleAnalyzerPlugin } from "rolldown/experimental";
import { mergeConfig } from "vite";
import base from "./vite.config.ts";

export default mergeConfig(base, {
  environments: {
    client: {
      build: {
        rolldownOptions: {
          plugins: [bundleAnalyzerPlugin({ format: "md", fileName: "analyze-client.md" })],
          devtools: { mode: "report" },
        },
      },
    },
  },
});
