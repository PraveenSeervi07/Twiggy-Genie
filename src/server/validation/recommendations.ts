import { z } from "zod";
import { ALLERGENS, CITIES, DIETARY_TYPES } from "@/lib/domain/catalog";

export const recommendationsRequestSchema = z
  .object({
    city: z.enum(CITIES).optional(),
    query: z.string().trim().max(120).optional(),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    excludeAllergens: z
      .array(z.enum(ALLERGENS))
      .max(ALLERGENS.length)
      .transform((items) => Array.from(new Set(items)).sort())
      .optional(),
    maxPriceInr: z.number().positive().max(10_000).optional(),
    maxPrepMinutes: z.number().int().min(5).max(180).optional(),
    openOnly: z.boolean().default(true),
    includeNeedsVerification: z.boolean().default(true),
    limit: z.number().int().min(1).max(20).default(6),
  })
  .strict();

export type RecommendationsRequestInput = z.infer<
  typeof recommendationsRequestSchema
>;
