import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { minLength, object, pipe, string } from "valibot";
import { authenticateWithPassword } from "~/lib/auth";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  password: pipe(string(), minLength(1, "Password is required")),
});

export const login = createServerFn({ method: "POST" })
  .validator(validate(inputSchema))
  .handler(async ({ data }) => {
    const success = await authenticateWithPassword(data.password);
    if (!success) {
      return { success };
    }

    throw redirect({ to: "/" });
  });
