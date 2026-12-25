import { prisma } from "@/server/db";
import {
  ALLERGEN_LABELS,
  CITY_LABELS,
  DIETARY_LABELS,
  formatInr,
  inrToPaise,
  type Allergen,
  type City,
  type DietaryType,
} from "@/lib/domain/catalog";
import {
  evaluateDishSafety,
  resolveEffectivePolicy,
  type DishSafetyEvaluation,
  type SafetyPolicy,
  type SafetyProfile,
} from "./safety-policy";

export interface RecommendationMemoryHint {
  category: string;
  value: string;
}

export interface RecommendationQuery {
  city?: City;
  query?: string;
  dietaryType?: DietaryType;
  excludeAllergens?: Allergen[];
  maxPriceInr?: number;
  maxPrepMinutes?: number;
  openOnly?: boolean;
  includeNeedsVerification?: boolean;
  limit?: number;
  memoryHints?: readonly RecommendationMemoryHint[];
  contextTags?: readonly string[];
  contextLabel?: string;
}

export interface RecommendedDishItem {
  dishId: string;
  dishSlug: string;
  dishName: string;
  category: string;
  description: string;
  pricePaise: number;
  dietaryType: string;
  containsOnionGarlic: boolean | null;
  allergenConfidence: string;
  prepMinutes: number;
  prepMinutesSource: "dish" | "restaurant_avg";
  isSignature: boolean;
  isAvailable: boolean;
  allergens: Array<{ allergen: string; severity: string; source: string | null }>;
  safety: DishSafetyEvaluation;
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
    rating: number;
    reviewCount: number;
    avgPrepMinutes: number;
    isOpen: boolean;
    supportsJain: boolean;
  };
  matchScore: number; // Deterministic 0..100
  reasons: string[]; // Grounded strictly in real DB attributes
}

export interface RecommendationResult {
  items: RecommendedDishItem[];
  needsVerificationItems: RecommendedDishItem[];
  excludedBlockedCount: number;
  effectivePolicy: SafetyPolicy;
  appliedMaxPricePaise: number | null;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Computes a deterministic 0–100 Smart Meal Match score using strictly
 * grounded database attributes (never fabricated ratings/prep times/safety).
 *
 * Weights (total 100 max):
 * - Dietary & allergen safety confidence: 35 pts
 * - Budget fit:                           25 pts
 * - Restaurant rating:                    20 pts
 * - Preparation time:                     12 pts
 * - Signature dish bonus:                  8 pts
 */
export function scoreDish(params: {
  dish: {
    pricePaise: number;
    dietaryType: string;
    containsOnionGarlic: boolean | null;
    allergenConfidence: string;
    prepMinutes: number | null;
    isSignature: boolean;
  };
  restaurant: {
    rating: number;
    avgPrepMinutes: number;
    city: string;
  };
  safety: DishSafetyEvaluation;
  policy: SafetyPolicy;
  maxPricePaise: number | null;
}): { score: number; reasons: string[]; prepMinutes: number; prepMinutesSource: "dish" | "restaurant_avg" } {
  const { dish, restaurant, safety, policy, maxPricePaise } = params;
  const reasons: string[] = [];

  // 1. Safety & confidence (0..35)
  let safetyScore = 0;
  if (safety.status === "safe") {
    safetyScore = dish.allergenConfidence === "verified" ? 35 : dish.allergenConfidence === "declared" ? 28 : 20;
    if (policy.dietaryType === "jain" && dish.dietaryType === "jain" && dish.containsOnionGarlic === false) {
      reasons.push("Jain-verified (no onion, garlic, or root vegetables)");
    } else {
      reasons.push(`Matches ${DIETARY_LABELS[policy.dietaryType] ?? policy.dietaryType} preference (${dish.dietaryType.replace("_", "-")})`);
    }
    if (policy.excludeAllergens.length > 0 && dish.allergenConfidence === "verified") {
      reasons.push(
        `Verified free of excluded allergen(s): ${policy.excludeAllergens
          .map((a) => ALLERGEN_LABELS[a] ?? a)
          .join(", ")}`,
      );
    } else if (dish.allergenConfidence === "verified") {
      reasons.push("Allergen metadata verified");
    } else if (dish.allergenConfidence === "declared") {
      reasons.push("Allergen metadata declared by kitchen");
    }
  } else {
    // needs_verification — never claim allergen-free!
    safetyScore = 10;
    reasons.push("Allergen information is unknown — verify with kitchen before ordering");
  }

  // 2. Budget fit (0..25)
  let budgetScore = 18;
  if (maxPricePaise !== null && maxPricePaise > 0) {
    const ratio = dish.pricePaise / maxPricePaise;
    if (ratio <= 0.65) {
      budgetScore = 25;
    } else if (ratio <= 0.85) {
      budgetScore = 22;
    } else if (ratio <= 1.0) {
      budgetScore = 18;
    } else {
      budgetScore = 0;
    }
    reasons.push(`Within ${formatInr(maxPricePaise)} budget (${formatInr(dish.pricePaise)})`);
  } else {
    if (dish.pricePaise <= 25_000) {
      budgetScore = 24;
      reasons.push(`Value pick at ${formatInr(dish.pricePaise)}`);
    } else if (dish.pricePaise <= 45_000) {
      budgetScore = 19;
      reasons.push(`Moderately priced at ${formatInr(dish.pricePaise)}`);
    } else {
      budgetScore = 14;
      reasons.push(`Priced at ${formatInr(dish.pricePaise)}`);
    }
  }

  // 3. Restaurant rating (0..20)
  const boundedRating = Math.max(0, Math.min(5, restaurant.rating));
  const ratingScore = Math.round((boundedRating / 5) * 20);
  if (boundedRating >= 4.5) {
    reasons.push(`Highly rated kitchen (${boundedRating.toFixed(1)}/5)`);
  } else if (boundedRating > 0) {
    reasons.push(`Rated ${boundedRating.toFixed(1)}/5 in ${CITY_LABELS[restaurant.city as City] ?? restaurant.city}`);
  }

  // 4. Prep time (0..12) — strictly grounded in dish.prepMinutes or restaurant.avgPrepMinutes
  const prepMinutesSource: "dish" | "restaurant_avg" =
    dish.prepMinutes !== null ? "dish" : "restaurant_avg";
  const prepMinutes = dish.prepMinutes ?? restaurant.avgPrepMinutes;
  let prepScore = 6;
  if (prepMinutes <= 15) {
    prepScore = 12;
    reasons.push(`Quick prep (~${prepMinutes} min)`);
  } else if (prepMinutes <= 22) {
    prepScore = 9;
    reasons.push(`Moderate prep (~${prepMinutes} min)`);
  } else if (prepMinutes <= 30) {
    prepScore = 6;
  } else {
    prepScore = 3;
  }

  // 5. Signature bonus (0..8)
  const signatureScore = dish.isSignature ? 8 : 0;
  if (dish.isSignature) {
    reasons.push("Signature house dish");
  }

  return {
    score: clampScore(safetyScore + budgetScore + ratingScore + prepScore + signatureScore),
    reasons,
    prepMinutes,
    prepMinutesSource,
  };
}

export async function recommendDishes(
  input: RecommendationQuery,
  userProfile?: Partial<SafetyProfile> | null,
): Promise<RecommendationResult> {
  const effectivePolicy = resolveEffectivePolicy(userProfile, {
    dietaryType: input.dietaryType ?? null,
    excludeAllergens: input.excludeAllergens ?? null,
  });

  const maxPricePaise =
    input.maxPriceInr !== undefined ? inrToPaise(input.maxPriceInr) : null;
  const limit = Math.max(1, Math.min(20, input.limit ?? 6));

  const dishes = await prisma.dish.findMany({
    where: {
      isAvailable: true,
      ...(maxPricePaise !== null ? { pricePaise: { lte: maxPricePaise } } : {}),
      restaurant: {
        ...(input.city ? { city: input.city } : {}),
        ...(input.openOnly === false ? {} : { isOpen: true }),
      },
    },
    include: {
      allergens: {
        select: { allergen: true, severity: true, source: true },
      },
      restaurant: {
        select: {
          id: true,
          slug: true,
          name: true,
          city: true,
          locality: true,
          rating: true,
          reviewCount: true,
          avgPrepMinutes: true,
          isOpen: true,
          supportsJain: true,
          cuisineTags: true,
        },
      },
    },
  });

  const qLower = input.query?.trim().toLowerCase();
  const safeItems: RecommendedDishItem[] = [];
  const needsVerificationItems: RecommendedDishItem[] = [];
  let excludedBlockedCount = 0;

  for (const dish of dishes) {
    if (qLower) {
      const cuisineMatch = dish.restaurant.cuisineTags.toLowerCase().includes(qLower);
      const textMatch =
        dish.name.toLowerCase().includes(qLower) ||
        dish.description.toLowerCase().includes(qLower) ||
        dish.category.toLowerCase().includes(qLower) ||
        dish.restaurant.name.toLowerCase().includes(qLower) ||
        dish.restaurant.locality.toLowerCase().includes(qLower) ||
        cuisineMatch;
      if (!textMatch) {
        continue;
      }
    }

    const effectivePrep = dish.prepMinutes ?? dish.restaurant.avgPrepMinutes;
    if (
      input.maxPrepMinutes !== undefined &&
      effectivePrep > input.maxPrepMinutes
    ) {
      continue;
    }

    let keyIngredients: string[] = [];
    try {
      const parsed: unknown = JSON.parse(dish.keyIngredientsJson);
      if (Array.isArray(parsed)) {
        keyIngredients = parsed.filter((v): v is string => typeof v === "string");
      }
    } catch {
      keyIngredients = [];
    }

    const safety = evaluateDishSafety({ ...dish, keyIngredients }, effectivePolicy);
    if (
      safety.status === "blocked_dietary" ||
      safety.status === "blocked_allergen"
    ) {
      excludedBlockedCount += 1;
      continue;
    }

    const scored = scoreDish({
      dish,
      restaurant: dish.restaurant,
      safety,
      policy: effectivePolicy,
      maxPricePaise,
    });

    // Safe, bounded personalization & context bonus (+0..10 total), applied strictly
    // AFTER dietary and allergen blocking rules have already passed.
    let personalBonus = 0;
    const bonusReasons: string[] = [];
    const searchable = [
      dish.name,
      dish.description,
      dish.category,
      dish.restaurant.name,
      dish.restaurant.cuisineTags,
    ]
      .join(" ")
      .toLowerCase();

    if (input.memoryHints && input.memoryHints.length > 0 && safety.status === "safe") {
      for (const mem of input.memoryHints) {
        const valLower = mem.value.toLowerCase();
        if (mem.category === "cuisine") {
          const token = valLower.replace(/\s+/g, "_");
          if (searchable.includes(valLower) || searchable.includes(token)) {
            personalBonus += 5;
            bonusReasons.push(`Matches your saved ${mem.value} preference`);
            break;
          }
        } else if (mem.category === "restaurant" && dish.restaurant.name.toLowerCase().includes(valLower)) {
          personalBonus += 5;
          bonusReasons.push(`Previously favored kitchen (${dish.restaurant.name})`);
          break;
        } else if (mem.category === "dish" && dish.name.toLowerCase().includes(valLower)) {
          personalBonus += 4;
          bonusReasons.push(`Matches your saved dish preference (${mem.value})`);
          break;
        } else if (mem.category === "spice" && dish.spiceLevel !== null) {
          if (
            (valLower.includes("mild") && dish.spiceLevel <= 1) ||
            (valLower.includes("spicy") && dish.spiceLevel >= 2) ||
            (valLower.includes("medium") && dish.spiceLevel === 1)
          ) {
            personalBonus += 3;
            bonusReasons.push(`Matches your ${mem.value} preference`);
            break;
          }
        }
      }
    }

    if (input.contextTags && input.contextTags.length > 0 && safety.status === "safe") {
      const matchedTag = input.contextTags.find((tag) => searchable.includes(tag.toLowerCase()));
      if (matchedTag) {
        personalBonus += 3;
        bonusReasons.push(
          input.contextLabel
            ? `Fits ${input.contextLabel}`
            : `Great fit right now (${matchedTag})`,
        );
      }
    }

    const finalScore = clampScore(scored.score + Math.min(10, personalBonus));

    const mapped: RecommendedDishItem = {
      dishId: dish.id,
      dishSlug: dish.slug,
      dishName: dish.name,
      category: dish.category,
      description: dish.description,
      pricePaise: dish.pricePaise,
      dietaryType: dish.dietaryType,
      containsOnionGarlic: dish.containsOnionGarlic,
      allergenConfidence: dish.allergenConfidence,
      prepMinutes: scored.prepMinutes,
      prepMinutesSource: scored.prepMinutesSource,
      isSignature: dish.isSignature,
      isAvailable: dish.isAvailable,
      allergens: dish.allergens,
      safety,
      restaurant: {
        id: dish.restaurant.id,
        slug: dish.restaurant.slug,
        name: dish.restaurant.name,
        city: dish.restaurant.city,
        locality: dish.restaurant.locality,
        rating: dish.restaurant.rating,
        reviewCount: dish.restaurant.reviewCount,
        avgPrepMinutes: dish.restaurant.avgPrepMinutes,
        isOpen: dish.restaurant.isOpen,
        supportsJain: dish.restaurant.supportsJain,
      },
      matchScore: finalScore,
      reasons: [...scored.reasons, ...bonusReasons],
    };

    if (safety.status === "safe") {
      safeItems.push(mapped);
    } else if (safety.status === "needs_verification") {
      needsVerificationItems.push(mapped);
    }
  }

  const sortFn = (a: RecommendedDishItem, b: RecommendedDishItem) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (b.restaurant.rating !== a.restaurant.rating)
      return b.restaurant.rating - a.restaurant.rating;
    if (a.pricePaise !== b.pricePaise) return a.pricePaise - b.pricePaise;
    return a.dishName.localeCompare(b.dishName);
  };

  safeItems.sort(sortFn);
  needsVerificationItems.sort(sortFn);

  return {
    items: safeItems.slice(0, limit),
    needsVerificationItems:
      input.includeNeedsVerification === false
        ? []
        : needsVerificationItems.slice(0, 6),
    excludedBlockedCount,
    effectivePolicy,
    appliedMaxPricePaise: maxPricePaise,
  };
}
