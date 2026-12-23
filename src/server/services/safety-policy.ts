import {
  DIETARY_TYPES,
  type Allergen,
  type AllergenConfidence,
  type DietaryType,
} from "@/lib/domain/catalog";

export interface SafetyProfile {
  dietaryPreference: DietaryType;
  excludeAllergens: readonly Allergen[];
}

export interface SafetyPolicy {
  dietaryType: DietaryType;
  allowedDietaryTypes: DietaryType[];
  excludeAllergens: Allergen[];
}

export interface DishAllergenEntry {
  allergen: string;
  severity: string;
  source?: string | null;
}

export interface DishSafetyInput {
  dietaryType: string;
  containsOnionGarlic: boolean | null;
  allergenConfidence: string;
  allergens: readonly DishAllergenEntry[];
}

export type DishSafetyStatus =
  | "safe"
  | "blocked_dietary"
  | "blocked_allergen"
  | "needs_verification";

export interface DishSafetyEvaluation {
  status: DishSafetyStatus;
  reasons: string[];
  matchedAllergens: string[];
  confidence: AllergenConfidence;
}

function dietaryRank(dietary: DietaryType): number {
  return DIETARY_TYPES.indexOf(dietary);
}

export function isDietaryType(value: string): value is DietaryType {
  return (DIETARY_TYPES as readonly string[]).includes(value);
}

/**
 * Strict dietary hierarchy:
 * jain -> [jain]
 * veg -> [jain, veg]
 * eggetarian -> [jain, veg, eggetarian]
 * non_veg -> [jain, veg, eggetarian, non_veg]
 */
export function getAllowedDietaryTypes(dietary: DietaryType): DietaryType[] {
  const rank = dietaryRank(dietary);
  return DIETARY_TYPES.slice(0, rank + 1);
}

export function getStrictestDietary(
  a: DietaryType,
  b: DietaryType,
): DietaryType {
  return dietaryRank(a) <= dietaryRank(b) ? a : b;
}

/**
 * Effective policy is ALWAYS the strictest intersection of saved profile
 * and explicit request overrides. A request parameter can tighten safety,
 * never weaken saved dietary restrictions or drop saved allergen exclusions.
 */
export function resolveEffectivePolicy(
  profile?: Partial<SafetyProfile> | null,
  overrides?: {
    dietaryType?: DietaryType | null;
    excludeAllergens?: readonly Allergen[] | null;
  } | null,
): SafetyPolicy {
  const baseDietary: DietaryType = profile?.dietaryPreference ?? "non_veg";
  const overrideDietary = overrides?.dietaryType ?? null;
  const dietaryType = overrideDietary
    ? getStrictestDietary(baseDietary, overrideDietary)
    : baseDietary;

  const mergedAllergens = new Set<Allergen>([
    ...(profile?.excludeAllergens ?? []),
    ...(overrides?.excludeAllergens ?? []),
  ]);

  return {
    dietaryType,
    allowedDietaryTypes: getAllowedDietaryTypes(dietaryType),
    excludeAllergens: Array.from(mergedAllergens).sort(),
  };
}

export function evaluateDishSafety(
  dish: DishSafetyInput,
  policy: SafetyPolicy,
): DishSafetyEvaluation {
  const reasons: string[] = [];
  const confidence: AllergenConfidence =
    dish.allergenConfidence === "verified" ||
    dish.allergenConfidence === "declared" ||
    dish.allergenConfidence === "unknown"
      ? dish.allergenConfidence
      : "unknown";

  const dishDietary = isDietaryType(dish.dietaryType)
    ? dish.dietaryType
    : "non_veg";

  if (!policy.allowedDietaryTypes.includes(dishDietary)) {
    reasons.push(
      `Dish is ${dishDietary}, which conflicts with ${policy.dietaryType} preference.`,
    );
    return {
      status: "blocked_dietary",
      reasons,
      matchedAllergens: [],
      confidence,
    };
  }

  if (policy.dietaryType === "jain" && dish.containsOnionGarlic !== false) {
    reasons.push(
      dish.containsOnionGarlic === true
        ? "Contains onion, garlic, or root vegetables."
        : "Onion/garlic status is unverified for Jain compliance.",
    );
    return {
      status: "blocked_dietary",
      reasons,
      matchedAllergens: [],
      confidence,
    };
  }

  const excludedSet = new Set<string>(policy.excludeAllergens);
  const matchedAllergens = Array.from(
    new Set(
      dish.allergens
        .filter((entry) => excludedSet.has(entry.allergen))
        .map((entry) => entry.allergen),
    ),
  ).sort();

  if (matchedAllergens.length > 0) {
    reasons.push(`Contains excluded allergen(s): ${matchedAllergens.join(", ")}.`);
    return {
      status: "blocked_allergen",
      reasons,
      matchedAllergens,
      confidence,
    };
  }

  if (policy.excludeAllergens.length > 0 && confidence === "unknown") {
    reasons.push(
      "Allergen information is unknown; verify ingredients before ordering.",
    );
    return {
      status: "needs_verification",
      reasons,
      matchedAllergens: [],
      confidence,
    };
  }

  return {
    status: "safe",
    reasons: [],
    matchedAllergens: [],
    confidence,
  };
}
