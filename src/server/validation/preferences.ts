import { z } from "zod";
import { ALLERGENS, CITIES, DIETARY_TYPES } from "@/lib/domain/catalog";

export const updatePreferencesSchema = z
  .object({
    defaultCity: z.enum(CITIES).nullable().optional(),
    dietaryPreference: z.enum(DIETARY_TYPES).optional(),
    allergenExclusions: z
      .array(z.enum(ALLERGENS))
      .max(ALLERGENS.length)
      .transform((items) => Array.from(new Set(items)).sort())
      .optional(),
    defaultBudgetInr: z
      .number()
      .int("Budget must be a whole INR amount.")
      .min(100, "Budget must be at least ₹100.")
      .max(10_000, "Budget must be at most ₹10,000.")
      .nullable()
      .optional(),
  })
  .strict();

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
