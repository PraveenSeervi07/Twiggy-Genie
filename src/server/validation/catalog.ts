import { z } from "zod";
import {
  ALLERGENS,
  CITIES,
  DIETARY_TYPES,
  DISH_CATEGORIES,
} from "@/lib/domain/catalog";

const allergenEnum = z.enum(ALLERGENS);

const excludeAllergensParam = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((raw) => {
    if (!raw) return undefined;
    const parts = Array.isArray(raw) ? raw : raw.split(",");
    const cleaned = parts
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0);
    return cleaned.length > 0 ? Array.from(new Set(cleaned)) : undefined;
  })
  .pipe(z.array(allergenEnum).optional());

const optionalPositiveNumber = z
  .preprocess((value) => {
    if (value === undefined || value === null || value === "") return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : value;
  }, z.number().positive().optional());

export const restaurantQuerySchema = z.object({
  city: z.enum(CITIES).optional(),
  q: z.string().trim().max(120).optional(),
  cuisine: z.string().trim().max(60).optional(),
  locality: z.string().trim().max(80).optional(),
  minRating: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === "") return undefined;
      const num = Number(value);
      return Number.isFinite(num) ? num : value;
    }, z.number().min(0).max(5).optional()),
  maxPrepMinutes: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === "") return undefined;
      const num = Number(value);
      return Number.isFinite(num) ? num : value;
    }, z.number().int().min(5).max(180).optional()),
  openOnly: z
    .preprocess((value) => {
      if (value === "true" || value === true) return true;
      if (value === "false" || value === false) return false;
      return undefined;
    }, z.boolean().optional()),
  dietaryType: z.enum(DIETARY_TYPES).optional(),
  excludeAllergens: excludeAllergensParam,
  maxPriceInr: optionalPositiveNumber,
  sortBy: z.enum(["rating", "prep_asc", "price_asc", "safe_desc"]).optional(),
  limit: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === "") return 12;
      return Number(value);
    }, z.number().int().min(1).max(24))
    .default(12),
  offset: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === "") return 0;
      return Number(value);
    }, z.number().int().min(0).max(10_000))
    .default(0),
});

export const menuQuerySchema = z.object({
  dietaryType: z.enum(DIETARY_TYPES).optional(),
  excludeAllergens: excludeAllergensParam,
  maxPriceInr: optionalPositiveNumber,
  category: z.enum(DISH_CATEGORIES).optional(),
});

export type RestaurantQueryInput = z.infer<typeof restaurantQuerySchema>;
export type MenuQueryInput = z.infer<typeof menuQuerySchema>;
