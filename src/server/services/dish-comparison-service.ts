import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import {
  ALLERGEN_LABELS,
  DIETARY_LABELS,
  inrToPaise,
  type Allergen,
  type DietaryType,
} from "@/lib/domain/catalog";
import type { CompareDishesInput } from "@/server/validation/differentiators";
import { scoreDish } from "./recommendation-service";
import {
  evaluateDishSafety,
  resolveEffectivePolicy,
  type DishSafetyEvaluation,
  type SafetyPolicy,
  type SafetyProfile,
} from "./safety-policy";

export interface ComparedDishDto {
  dishId: string;
  dishSlug: string;
  dishName: string;
  category: string;
  pricePaise: number;
  dietaryType: string;
  dietaryLabel: string;
  containsOnionGarlic: boolean | null;
  allergenConfidence: string;
  allergens: Array<{ allergen: string; label: string; severity: string; source: string | null }>;
  prepMinutes: number | null;
  prepMinutesNote: string;
  isAvailable: boolean;
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
    rating: number;
    avgPrepMinutes: number;
    isOpen: boolean;
  };
  safety: DishSafetyEvaluation;
  eligible: boolean;
  matchScore: number;
  scoreReasons: string[];
  unavailableFields: string[];
}

export interface DishComparisonResult {
  dishes: ComparedDishDto[];
  bestSafeDishId: string | null;
  effectivePolicy: SafetyPolicy;
  summary: string;
}

export async function compareDishes(
  input: CompareDishesInput,
  userProfile?: Partial<SafetyProfile> | null,
): Promise<DishComparisonResult> {
  const effectivePolicy = resolveEffectivePolicy(userProfile, {
    dietaryType: input.dietaryType ?? null,
    excludeAllergens: input.excludeAllergens ?? null,
  });

  const maxPricePaise =
    input.maxPriceInr !== undefined ? inrToPaise(input.maxPriceInr) : null;

  const rows = await prisma.dish.findMany({
    where: { id: { in: input.dishIds } },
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
          avgPrepMinutes: true,
          isOpen: true,
        },
      },
    },
  });

  if (rows.length !== input.dishIds.length) {
    throw new AppError("NOT_FOUND", 404, "One or more selected dishes were not found.");
  }

  // Preserve requested order
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = input.dishIds.map((id) => byId.get(id)!);

  const dishes: ComparedDishDto[] = ordered.map((dish) => {
    const safety = evaluateDishSafety(dish, effectivePolicy);
    const unavailableFields: string[] = [];

    if (dish.prepMinutes === null) {
      unavailableFields.push("Dish-specific prep time unavailable (using restaurant average)");
    }
    if (dish.allergenConfidence === "unknown") {
      unavailableFields.push("Allergen metadata is unknown");
    }
    if (dish.containsOnionGarlic === null) {
      unavailableFields.push("Onion/garlic status unverified");
    }

    const isSafe = safety.status === "safe" && dish.isAvailable && dish.restaurant.isOpen;

    // Never allow a high score to override dietary/allergen safety restrictions!
    if (
      safety.status === "blocked_dietary" ||
      safety.status === "blocked_allergen"
    ) {
      return {
        dishId: dish.id,
        dishSlug: dish.slug,
        dishName: dish.name,
        category: dish.category,
        pricePaise: dish.pricePaise,
        dietaryType: dish.dietaryType,
        dietaryLabel: DIETARY_LABELS[dish.dietaryType as DietaryType] ?? dish.dietaryType,
        containsOnionGarlic: dish.containsOnionGarlic,
        allergenConfidence: dish.allergenConfidence,
        allergens: dish.allergens.map((a) => ({
          allergen: a.allergen,
          label: ALLERGEN_LABELS[a.allergen as Allergen] ?? a.allergen,
          severity: a.severity,
          source: a.source,
        })),
        prepMinutes: dish.prepMinutes,
        prepMinutesNote:
          dish.prepMinutes !== null
            ? `${dish.prepMinutes} min (dish)`
            : `Unavailable (kitchen avg ~${dish.restaurant.avgPrepMinutes} min)`,
        isAvailable: dish.isAvailable,
        restaurant: dish.restaurant,
        safety,
        eligible: false,
        matchScore: 0,
        scoreReasons: [
          `Score set to 0: ${safety.reasons[0] ?? "Blocked by dietary/allergen policy."}`,
        ],
        unavailableFields,
      };
    }

    const scored = scoreDish({
      dish,
      restaurant: dish.restaurant,
      safety,
      policy: effectivePolicy,
      maxPricePaise,
    });

    // Do not reward missing prep time or unknown allergen status
    let adjustedScore = scored.score;
    const scoreReasons = [...scored.reasons];
    if (dish.prepMinutes === null) {
      scoreReasons.push("Dish prep time not specified; kitchen average shown for reference");
    }
    if (!dish.isAvailable || !dish.restaurant.isOpen) {
      adjustedScore = 0;
      scoreReasons.unshift("Currently unavailable or kitchen closed");
    }

    return {
      dishId: dish.id,
      dishSlug: dish.slug,
      dishName: dish.name,
      category: dish.category,
      pricePaise: dish.pricePaise,
      dietaryType: dish.dietaryType,
      dietaryLabel: DIETARY_LABELS[dish.dietaryType as DietaryType] ?? dish.dietaryType,
      containsOnionGarlic: dish.containsOnionGarlic,
      allergenConfidence: dish.allergenConfidence,
      allergens: dish.allergens.map((a) => ({
        allergen: a.allergen,
        label: ALLERGEN_LABELS[a.allergen as Allergen] ?? a.allergen,
        severity: a.severity,
        source: a.source,
      })),
      prepMinutes: dish.prepMinutes,
      prepMinutesNote:
        dish.prepMinutes !== null
          ? `${dish.prepMinutes} min`
          : `Unavailable (kitchen avg ~${dish.restaurant.avgPrepMinutes} min)`,
      isAvailable: dish.isAvailable,
      restaurant: dish.restaurant,
      safety,
      eligible: isSafe,
      matchScore: adjustedScore,
      scoreReasons,
      unavailableFields,
    };
  });

  const eligibleSorted = dishes
    .filter((d) => d.eligible)
    .sort((a, b) => b.matchScore - a.matchScore || a.pricePaise - b.pricePaise);

  const bestSafeDishId = eligibleSorted[0]?.dishId ?? null;
  const summary = bestSafeDishId
    ? `Top safe match: ${eligibleSorted[0]!.dishName} (${eligibleSorted[0]!.matchScore}/100).`
    : "None of the compared dishes are currently safe and available under your active policy.";

  return {
    dishes,
    bestSafeDishId,
    effectivePolicy,
    summary,
  };
}
