import type { AllergenConfidence } from "@/lib/domain/catalog";

export type TransparencyFieldStatus =
  | "known"
  | "partial"
  | "unknown"
  | "missing"
  | "unavailable";

export interface TransparencyBreakdownItem {
  key: "ingredients" | "allergens" | "dietary_allium" | "prep_description";
  label: string;
  points: number;
  maxPoints: number;
  status: TransparencyFieldStatus;
  detail: string;
}

export interface FoodTransparencyReport {
  score: number;
  maxScore: 100;
  disclaimer: string;
  breakdown: TransparencyBreakdownItem[];
}

export const TRANSPARENCY_DISCLAIMER =
  "Information-completeness score only. It is NOT a food-safety, health, nutritional, or allergen-free guarantee.";

export function computeFoodTransparencyScore(input: {
  keyIngredients: readonly string[];
  allergenConfidence: AllergenConfidence;
  dietaryType: string | null | undefined;
  containsOnionGarlic: boolean | null;
  prepMinutes: number | null;
  description: string | null | undefined;
}): FoodTransparencyReport {
  const ingCount = input.keyIngredients.length;
  const ingPoints = ingCount >= 3 ? 35 : ingCount >= 1 ? 20 : 0;
  const ingStatus: TransparencyFieldStatus =
    ingCount >= 3 ? "known" : ingCount >= 1 ? "partial" : "missing";
  const ingDetail =
    ingCount >= 3
      ? `${ingCount} key ingredients listed.`
      : ingCount >= 1
        ? `Only ${ingCount} key ingredient(s) listed.`
        : "No key ingredients listed.";

  let allergenPoints = 0;
  let allergenStatus: TransparencyFieldStatus = "unknown";
  let allergenDetail = "Allergen confidence is unknown; cannot assume allergen-free.";
  if (input.allergenConfidence === "verified") {
    allergenPoints = 35;
    allergenStatus = "known";
    allergenDetail = "Allergen declaration is verified.";
  } else if (input.allergenConfidence === "declared") {
    allergenPoints = 25;
    allergenStatus = "known";
    allergenDetail = "Allergen declaration is kitchen-declared.";
  }

  let dietaryPoints = 0;
  const hasDietary = Boolean(input.dietaryType && input.dietaryType.trim().length > 0);
  if (hasDietary) dietaryPoints += 10;
  if (input.containsOnionGarlic !== null) dietaryPoints += 10;
  const dietaryStatus: TransparencyFieldStatus =
    hasDietary && input.containsOnionGarlic !== null
      ? "known"
      : hasDietary || input.containsOnionGarlic !== null
        ? "partial"
        : "unknown";
  const dietaryDetail =
    input.containsOnionGarlic === null
      ? "Dietary tag present, but onion/garlic status is unknown."
      : `Dietary tag (${input.dietaryType ?? "unknown"}) and onion/garlic status recorded.`;

  let prepDescPoints = 0;
  if (input.prepMinutes !== null && input.prepMinutes > 0) prepDescPoints += 5;
  if (input.description && input.description.trim().length >= 12) prepDescPoints += 5;
  const prepDescStatus: TransparencyFieldStatus =
    prepDescPoints === 10
      ? "known"
      : prepDescPoints > 0
        ? "partial"
        : "unavailable";
  const prepDescDetail =
    input.prepMinutes === null
      ? "Preparation time unavailable."
      : `Prep time (${input.prepMinutes}m) and description provided.`;

  const score = ingPoints + allergenPoints + dietaryPoints + prepDescPoints;

  return {
    score,
    maxScore: 100,
    disclaimer: TRANSPARENCY_DISCLAIMER,
    breakdown: [
      {
        key: "ingredients",
        label: "Ingredient List",
        points: ingPoints,
        maxPoints: 35,
        status: ingStatus,
        detail: ingDetail,
      },
      {
        key: "allergens",
        label: "Allergen Declaration",
        points: allergenPoints,
        maxPoints: 35,
        status: allergenStatus,
        detail: allergenDetail,
      },
      {
        key: "dietary_allium",
        label: "Dietary & Allium Metadata",
        points: dietaryPoints,
        maxPoints: 20,
        status: dietaryStatus,
        detail: dietaryDetail,
      },
      {
        key: "prep_description",
        label: "Prep Time & Description",
        points: prepDescPoints,
        maxPoints: 10,
        status: prepDescStatus,
        detail: prepDescDetail,
      },
    ],
  };
}
