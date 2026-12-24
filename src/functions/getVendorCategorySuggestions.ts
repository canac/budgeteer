import { createServerFn } from "@tanstack/react-start";
import { object, string } from "valibot";
import { getPrisma } from "~/lib/prisma";
import { validate } from "~/lib/schemas";

const inputSchema = object({
  vendor: string(),
});

const SUGGESTION_COUNT = 3;

export interface CategorySuggestion {
  categoryId: string;
  name: string;
  date: string;
}

export const getVendorCategorySuggestions = createServerFn()
  .validator(validate(inputSchema))
  .handler(async ({ data: { vendor } }): Promise<CategorySuggestion[]> => {
    const history = await getPrisma()
      .orm.public.TransactionCategory.where((split) => split.transaction.some({ vendor }))
      .select("categoryId")
      .include("category")
      .include("transaction")
      .orderBy([
        (split) => split.transaction.date.desc(),
        (split) => split.transaction.createdAt.desc(),
        (split) => split.category.name.asc(),
      ])
      .all();

    const suggestions = new Map<string, CategorySuggestion>();
    for (const entry of history) {
      if (suggestions.size === SUGGESTION_COUNT) {
        break;
      }
      if (!suggestions.has(entry.categoryId)) {
        suggestions.set(entry.categoryId, {
          categoryId: entry.categoryId,
          name: entry.category.name,
          date: entry.transaction.date,
        });
      }
    }

    return [...suggestions.values()];
  });
