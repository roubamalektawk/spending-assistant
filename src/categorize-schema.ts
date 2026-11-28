import { z } from 'zod';

export const CATEGORIES = [
  'Groceries', 'Restaurants', 'Transport', 'Shopping',
  'Bills', 'Entertainment', 'Health',
] as const;

export const ResultSchema = z.object({
  results: z.array(
    z.object({
      merchant: z.string(),
      category: z.enum(CATEGORIES),
    }),
  ),
});

export type CategorizeResult = z.infer<typeof ResultSchema>;

export function parseResult(text: string, expectedCount: number): CategorizeResult {
  // Models often wrap JSON in ```json ... ``` — remove that first
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const data = JSON.parse(cleaned);          // throws if it isn't JSON at all
  const result = ResultSchema.parse(data);   // throws if the shape or a category is wrong

  if (result.results.length !== expectedCount) {
    throw new Error(`Expected ${expectedCount} results, got ${result.results.length}`);
  }
  return result;
}