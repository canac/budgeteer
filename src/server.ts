import handler from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";

export default {
  fetch(request) {
    return handler.fetch(request);
  },

  async scheduled() {
    // Loading Prisma statically here exceeds Cloudflare's 1 second Worker startup limit
    const [{ importAllTransactions }, { withRequestPrisma }] = await Promise.all([
      import("./lib/plaid/importAll.ts"),
      import("./lib/prisma.ts"),
    ]);
    await withRequestPrisma(env.HYPERDRIVE.connectionString, importAllTransactions);
  },
} satisfies ExportedHandler<Env>;
