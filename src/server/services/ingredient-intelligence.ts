import {
  ALLERGEN_LABELS,
  DIETARY_LABELS,
  type Allergen,
  type AllergenConfidence,
  type DietaryType,
} from "@/lib/domain/catalog";
import type { DishSafetyEvaluation, SafetyPolicy } from "./safety-policy";

export interface IngredientIntelligenceReport {
  keyIngredients: string[];
  ingredientsAvailable: boolean;
  dietaryType: string;
  dietaryLabel: string;
  dietaryCompatibility: {
    compatible: boolean;
    explanation: string;
  };
  jainCompatibility: {
    compatible: boolean;
    status: "verified_jain" | "contains_onion_garlic" | "unknown";
    explanation: string;
  };
  allergenConfidence: AllergenConfidence;
  allergens: Array<{
    allergen: string;
    label: string;
    severity: string;
    source: string | null;
  }>;
  allergenSummary: string;
  neverAssumeAllergenFreeNote: string | null;
}

export function buildIngredientIntelligence(
  dish: {
    dietaryType: string;
    containsOnionGarlic: boolean | null;
    allergenConfidence: string;
    keyIngredients: readonly string[];
    allergens: ReadonlyArray<{
      allergen: string;
      severity: string;
      source: string | null;
    }>;
  },
  policy: SafetyPolicy,
  safety: DishSafetyEvaluation,
): IngredientIntelligenceReport {
  const keyIngredients = dish.keyIngredients
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  const ingredientsAvailable = keyIngredients.length > 0;

  const dietaryLabel =
    DIETARY_LABELS[dish.dietaryType as DietaryType] ?? dish.dietaryType;
  const policyLabel =
    DIETARY_LABELS[policy.dietaryType] ?? policy.dietaryType;

  const dietaryCompatible = safety.status !== "blocked_dietary";
  const dietaryExplanation = dietaryCompatible
    ? `Compatible with your ${policyLabel} profile (dish is classified as ${dietaryLabel}).`
    : safety.reasons[0] ??
      `Conflicts with your ${policyLabel} profile (dish is classified as ${dietaryLabel}).`;

  let jainStatus: "verified_jain" | "contains_onion_garlic" | "unknown";
  let jainCompatible = false;
  let jainExplanation: string;

  if (dish.dietaryType === "jain" && dish.containsOnionGarlic === false) {
    jainStatus = "verified_jain";
    jainCompatible = true;
    jainExplanation =
      "Verified Jain-compliant: prepared without onion, garlic, or root vegetables.";
  } else if (dish.containsOnionGarlic === true) {
    jainStatus = "contains_onion_garlic";
    jainCompatible = false;
    jainExplanation =
      "Not Jain-compliant: contains onion, garlic, or root vegetables (or non-Jain ingredients).";
  } else {
    jainStatus = "unknown";
    jainCompatible = false;
    jainExplanation =
      "Onion/garlic status is unverified; do not assume Jain compliance.";
  }

  const confidence: AllergenConfidence =
    dish.allergenConfidence === "verified" ||
    dish.allergenConfidence === "declared" ||
    dish.allergenConfidence === "unknown"
      ? dish.allergenConfidence
      : "unknown";

  const allergens = dish.allergens.map((a) => ({
    allergen: a.allergen,
    label: ALLERGEN_LABELS[a.allergen as Allergen] ?? a.allergen,
    severity: a.severity,
    source: a.source,
  }));

  let allergenSummary: string;
  if (allergens.length > 0) {
    const parts = allergens.map(
      (a) => `${a.label}${a.source ? ` (from ${a.source})` : ""}`,
    );
    allergenSummary = `Declared allergens: ${parts.join(", ")}.`;
  } else if (confidence === "unknown") {
    allergenSummary =
      "Allergen metadata is unknown or incomplete for this dish.";
  } else {
    allergenSummary = `No major allergens listed (${confidence} metadata).`;
  }

  const neverAssumeAllergenFreeNote =
    confidence === "unknown"
      ? "Missing allergen data does NOT mean this dish is allergen-free. Verify directly with the kitchen."
      : null;

  return {
    keyIngredients,
    ingredientsAvailable,
    dietaryType: dish.dietaryType,
    dietaryLabel,
    dietaryCompatibility: {
      compatible: dietaryCompatible,
      explanation: dietaryExplanation,
    },
    jainCompatibility: {
      compatible: jainCompatible,
      status: jainStatus,
      explanation: jainExplanation,
    },
    allergenConfidence: confidence,
    allergens,
    allergenSummary,
    neverAssumeAllergenFreeNote,
  };
}
