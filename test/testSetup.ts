import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { disconnectPrisma, getPrisma, resetDatabase, setupDatabase } from "./helpers";
import { server } from "./mswServer";

process.env.PLAID_ENV = "sandbox";
process.env.PLAID_CLIENT_ID = "test_client_id";
process.env.PLAID_SECRET = "test_secret";

vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal()),
  createServerFn: () => {
    let validator: ((input: unknown) => unknown) | null = null;
    const builder = {
      validator: (validatorFn: (input: unknown) => unknown) => {
        validator = validatorFn;
        return builder;
      },
      middleware: () => builder,
      handler:
        (handlerFn: (ctx: unknown) => Promise<unknown>) => async (args?: { data?: unknown }) =>
          handlerFn({
            data: validator ? await validator(args?.data) : args?.data,
          }),
    };
    return builder;
  },
}));

vi.mock("~/lib/prisma", () => ({
  getPrisma,
}));

beforeAll(async () => {
  server.listen({ onUnhandledRequest: "error" });
  await setupDatabase();
});

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(async () => {
  server.close();
  await disconnectPrisma();
});
