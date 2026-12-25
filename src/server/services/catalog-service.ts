import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { inrToPaise } from "@/lib/domain/catalog";
import type {
  MenuQueryInput,
  RestaurantQueryInput,
} from "@/server/validation/catalog";
import {
  evaluateDishSafety,
  resolveEffectivePolicy,
  type DishSafetyEvaluation,
  type SafetyPolicy,
  type SafetyProfile,
} from "./safety-policy";
import {
  buildIngredientIntelligence,
  type IngredientIntelligenceReport,
} from "./ingredient-intelligence";
import {
  computeFoodTransparencyScore,
  type FoodTransparencyReport,
} from "./food-transparency";
import {
  aggregateMenuFreshness,
  evaluateDataFreshness,
  type DataFreshnessIndicator,
} from "./data-freshness";

function parseStringArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export interface RestaurantSearchItem {
  id: string;
  slug: string;
  name: string;
  city: string;
  locality: string;
  cuisineTags: string[];
  description: string;
  rating: number;
  reviewCount: number;
  avgPrepMinutes: number;
  priceTier: number;
  deliveryFeePaise: number;
  packagingFeePaise: number;
  isOpen: boolean;
  supportsJain: boolean;
  allergenPolicyNote: string | null;
  imagePath: string | null;
  dataProvenance: string;
  safeDishCount: number;
  needsVerificationCount: number;
  minSafePricePaise: number | null;
}

export interface RestaurantSearchResult {
  items: RestaurantSearchItem[];
  total: number;
  limit: number;
  offset: number;
  effectivePolicy: SafetyPolicy;
}

export async function searchRestaurants(
  query: RestaurantQueryInput,
  userProfile?: Partial<SafetyProfile> | null,
): Promise<RestaurantSearchResult> {
  const effectivePolicy = resolveEffectivePolicy(userProfile, {
    dietaryType: query.dietaryType ?? null,
    excludeAllergens: query.excludeAllergens ?? null,
  });

  const maxPricePaise =
    query.maxPriceInr !== undefined ? inrToPaise(query.maxPriceInr) : null;

  const restaurants = await prisma.restaurant.findMany({
    where: {
      ...(query.city ? { city: query.city } : {}),
      ...(query.openOnly === true ? { isOpen: true } : {}),
      ...(query.minRating !== undefined ? { rating: { gte: query.minRating } } : {}),
      ...(query.maxPrepMinutes !== undefined
        ? { avgPrepMinutes: { lte: query.maxPrepMinutes } }
        : {}),
      ...(query.locality
        ? { locality: { contains: query.locality, mode: "insensitive" } }
        : {}),
    },
    include: {
      dishes: {
        where: { isAvailable: true },
        include: {
          allergens: {
            select: { allergen: true, severity: true, source: true },
          },
        },
      },
    },
    orderBy: [{ isOpen: "desc" }, { rating: "desc" }, { name: "asc" }],
  });

  const qLower = query.q?.toLowerCase();
  const cuisineLower = query.cuisine?.toLowerCase();
  const hasDishFilter =
    Boolean(query.dietaryType) ||
    effectivePolicy.dietaryType !== "non_veg" ||
    effectivePolicy.excludeAllergens.length > 0 ||
    maxPricePaise !== null;

  const filtered: RestaurantSearchItem[] = [];

  for (const r of restaurants) {
    const cuisineTags = parseStringArray(r.cuisineTags);

    if (
      cuisineLower &&
      !cuisineTags.some((tag) => tag.toLowerCase().includes(cuisineLower))
    ) {
      continue;
    }

    if (qLower) {
      const matchesRestaurant =
        r.name.toLowerCase().includes(qLower) ||
        r.locality.toLowerCase().includes(qLower) ||
        r.description.toLowerCase().includes(qLower) ||
        cuisineTags.some((tag) => tag.toLowerCase().includes(qLower));
      const matchesDish = r.dishes.some(
        (d) =>
          d.name.toLowerCase().includes(qLower) ||
          d.description.toLowerCase().includes(qLower),
      );
      if (!matchesRestaurant && !matchesDish) {
        continue;
      }
    }

    let safeDishCount = 0;
    let needsVerificationCount = 0;
    let minSafePricePaise: number | null = null;

    for (const d of r.dishes) {
      if (maxPricePaise !== null && d.pricePaise > maxPricePaise) {
        continue;
      }
      const safety = evaluateDishSafety(d, effectivePolicy);
      if (safety.status === "safe") {
        safeDishCount += 1;
        if (minSafePricePaise === null || d.pricePaise < minSafePricePaise) {
          minSafePricePaise = d.pricePaise;
        }
      } else if (safety.status === "needs_verification") {
        needsVerificationCount += 1;
      }
    }

    if (hasDishFilter && safeDishCount === 0) {
      continue;
    }

    filtered.push({
      id: r.id,
      slug: r.slug,
      name: r.name,
      city: r.city,
      locality: r.locality,
      cuisineTags,
      description: r.description,
      rating: r.rating,
      reviewCount: r.reviewCount,
      avgPrepMinutes: r.avgPrepMinutes,
      priceTier: r.priceTier,
      deliveryFeePaise: r.deliveryFeePaise,
      packagingFeePaise: r.packagingFeePaise,
      isOpen: r.isOpen,
      supportsJain: r.supportsJain,
      allergenPolicyNote: r.allergenPolicyNote,
      imagePath: r.imagePath,
      dataProvenance: r.dataProvenance,
      safeDishCount,
      needsVerificationCount,
      minSafePricePaise,
    });
  }

  if (query.sortBy === "prep_asc") {
    filtered.sort(
      (a, b) =>
        Number(b.isOpen) - Number(a.isOpen) ||
        a.avgPrepMinutes - b.avgPrepMinutes ||
        b.rating - a.rating,
    );
  } else if (query.sortBy === "price_asc") {
    filtered.sort(
      (a, b) =>
        Number(b.isOpen) - Number(a.isOpen) ||
        (a.minSafePricePaise ?? Number.MAX_SAFE_INTEGER) -
          (b.minSafePricePaise ?? Number.MAX_SAFE_INTEGER) ||
        b.rating - a.rating,
    );
  } else if (query.sortBy === "safe_desc") {
    filtered.sort(
      (a, b) =>
        Number(b.isOpen) - Number(a.isOpen) ||
        b.safeDishCount - a.safeDishCount ||
        b.rating - a.rating,
    );
  }

  const total = filtered.length;
  const items = filtered.slice(query.offset, query.offset + query.limit);

  return {
    items,
    total,
    limit: query.limit,
    offset: query.offset,
    effectivePolicy,
  };
}

export interface MenuDishItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  pricePaise: number;
  dietaryType: string;
  jainAvailable: boolean;
  containsOnionGarlic: boolean | null;
  allergenConfidence: string;
  spiceLevel: number | null;
  prepMinutes: number | null;
  isSignature: boolean;
  keyIngredients: string[];
  allergens: Array<{ allergen: string; severity: string; source: string | null }>;
  safety: DishSafetyEvaluation;
  ingredientIntelligence: IngredientIntelligenceReport;
  transparency: FoodTransparencyReport;
  freshness: DataFreshnessIndicator;
}

export interface RestaurantMenuResult {
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
    cuisineTags: string[];
    description: string;
    rating: number;
    reviewCount: number;
    avgPrepMinutes: number;
    priceTier: number;
    deliveryFeePaise: number;
    packagingFeePaise: number;
    isOpen: boolean;
    supportsJain: boolean;
    allergenPolicyNote: string | null;
    imagePath: string | null;
    dataProvenance: string;
    freshness: DataFreshnessIndicator;
    menuFreshness: DataFreshnessIndicator;
  };
  effectivePolicy: SafetyPolicy;
  safeDishes: MenuDishItem[];
  needsVerificationDishes: MenuDishItem[];
  restrictedCount: number;
}

export async function getRestaurantMenuBySlug(
  slug: string,
  query: MenuQueryInput,
  userProfile?: Partial<SafetyProfile> | null,
): Promise<RestaurantMenuResult> {
  const effectivePolicy = resolveEffectivePolicy(userProfile, {
    dietaryType: query.dietaryType ?? null,
    excludeAllergens: query.excludeAllergens ?? null,
  });

  const maxPricePaise =
    query.maxPriceInr !== undefined ? inrToPaise(query.maxPriceInr) : null;

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    include: {
      dishes: {
        where: {
          isAvailable: true,
          ...(query.category ? { category: query.category } : {}),
        },
        include: {
          allergens: {
            select: { allergen: true, severity: true, source: true },
          },
        },
        orderBy: [{ category: "asc" }, { pricePaise: "asc" }],
      },
    },
  });

  if (!restaurant) {
    throw new AppError("NOT_FOUND", 404, "Restaurant not found.");
  }

  const safeDishes: MenuDishItem[] = [];
  const needsVerificationDishes: MenuDishItem[] = [];
  let restrictedCount = 0;

  for (const d of restaurant.dishes) {
    if (maxPricePaise !== null && d.pricePaise > maxPricePaise) {
      continue;
    }

    const safety = evaluateDishSafety(d, effectivePolicy);
    const keyIngredients = parseStringArray(d.keyIngredientsJson);
    const mapped: MenuDishItem = {
      id: d.id,
      slug: d.slug,
      name: d.name,
      category: d.category,
      description: d.description,
      pricePaise: d.pricePaise,
      dietaryType: d.dietaryType,
      jainAvailable: d.jainAvailable,
      containsOnionGarlic: d.containsOnionGarlic,
      allergenConfidence: d.allergenConfidence,
      spiceLevel: d.spiceLevel,
      prepMinutes: d.prepMinutes,
      isSignature: d.isSignature,
      keyIngredients,
      allergens: d.allergens,
      safety,
      ingredientIntelligence: buildIngredientIntelligence(
        {
          dietaryType: d.dietaryType,
          containsOnionGarlic: d.containsOnionGarlic,
          allergenConfidence: d.allergenConfidence,
          keyIngredients,
          allergens: d.allergens,
        },
        effectivePolicy,
        safety,
      ),
      transparency: computeFoodTransparencyScore({
        keyIngredients,
        allergenConfidence: d.allergenConfidence as "verified" | "declared" | "unknown",
        dietaryType: d.dietaryType,
        containsOnionGarlic: d.containsOnionGarlic,
        prepMinutes: d.prepMinutes,
        description: d.description,
      }),
      freshness: evaluateDataFreshness(d.updatedAt),
    };

    if (safety.status === "safe") {
      safeDishes.push(mapped);
    } else if (safety.status === "needs_verification") {
      needsVerificationDishes.push(mapped);
    } else {
      restrictedCount += 1;
    }
  }

  return {
    restaurant: {
      id: restaurant.id,
      slug: restaurant.slug,
      name: restaurant.name,
      city: restaurant.city,
      locality: restaurant.locality,
      cuisineTags: parseStringArray(restaurant.cuisineTags),
      description: restaurant.description,
      rating: restaurant.rating,
      reviewCount: restaurant.reviewCount,
      avgPrepMinutes: restaurant.avgPrepMinutes,
      priceTier: restaurant.priceTier,
      deliveryFeePaise: restaurant.deliveryFeePaise,
      packagingFeePaise: restaurant.packagingFeePaise,
      isOpen: restaurant.isOpen,
      supportsJain: restaurant.supportsJain,
      allergenPolicyNote: restaurant.allergenPolicyNote,
      imagePath: restaurant.imagePath,
      dataProvenance: restaurant.dataProvenance,
      freshness: evaluateDataFreshness(restaurant.updatedAt),
      menuFreshness: aggregateMenuFreshness(restaurant.dishes.map((d) => d.updatedAt)),
    },
    effectivePolicy,
    safeDishes,
    needsVerificationDishes,
    restrictedCount,
  };
}
