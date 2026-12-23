import { z } from "zod";
import { ALLERGENS, CITIES, DIETARY_TYPES } from "@/lib/domain/catalog";

export const compareDishesSchema = z
  .object({
    dishIds: z
      .array(z.string().trim().min(1).max(128))
      .min(2, "Select at least 2 dishes to compare.")
      .max(3, "You can compare up to 3 dishes at once.")
      .transform((ids) => Array.from(new Set(ids)))
      .refine((ids) => ids.length >= 2, {
        message: "Select at least 2 distinct dishes to compare.",
      }),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    excludeAllergens: z
      .array(z.enum(ALLERGENS))
      .max(ALLERGENS.length)
      .transform((items) => Array.from(new Set(items)).sort())
      .optional(),
    maxPriceInr: z.number().positive().max(10_000).optional(),
  })
  .strict();

export const budgetOptimizerSchema = z
  .object({
    budgetInr: z
      .number()
      .int("Budget must be a whole INR amount.")
      .min(50, "Budget must be at least ₹50.")
      .max(25_000, "Budget must be at most ₹25,000."),
    city: z.enum(CITIES).optional(),
    restaurantSlug: z.string().trim().min(1).max(120).optional(),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    excludeAllergens: z
      .array(z.enum(ALLERGENS))
      .max(ALLERGENS.length)
      .transform((items) => Array.from(new Set(items)).sort())
      .optional(),
    mealSize: z
      .number()
      .int()
      .min(1)
      .max(3)
      .default(2),
    includeBeverageOrDessert: z.boolean().default(true),
  })
  .strict();

export type CompareDishesInput = z.infer<typeof compareDishesSchema>;
export type BudgetOptimizerInput = z.infer<typeof budgetOptimizerSchema>;
