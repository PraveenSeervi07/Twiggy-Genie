import { describe, expect, it } from "vitest";
import { buildIngredientIntelligence } from "@/server/services/ingredient-intelligence";
import {
  evaluateDishSafety,
  resolveEffectivePolicy,
} from "@/server/services/safety-policy";

describe("INTL-04 Ingredient Intelligence", () => {
  it("displays key ingredients, verified Jain compatibility, and allergen sources", () => {
    const policy = resolveEffectivePolicy({
      dietaryPreference: "jain",
      excludeAllergens: ["peanuts"],
    });
    const dish = {
      dietaryType: "jain",
      containsOnionGarlic: false,
      allergenConfidence: "verified",
      keyIngredients: ["rice", "urad dal", "cow ghee"],
      allergens: [{ allergen: "dairy", severity: "contains", source: "cow ghee" }],
    };
    const safety = evaluateDishSafety(dish, policy);
    const report = buildIngredientIntelligence(dish, policy, safety);

    expect(report.ingredientsAvailable).toBe(true);
    expect(report.keyIngredients).toEqual(["rice", "urad dal", "cow ghee"]);
    expect(report.dietaryCompatibility.compatible).toBe(true);
    expect(report.jainCompatibility.compatible).toBe(true);
    expect(report.jainCompatibility.status).toBe("verified_jain");
    expect(report.allergenSummary).toContain("Dairy (from cow ghee)");
    expect(report.neverAssumeAllergenFreeNote).toBeNull();
  });

  it("handles missing ingredients and unknown allergen metadata safely without assuming allergen-free", () => {
    const policy = resolveEffectivePolicy({
      dietaryPreference: "veg",
      excludeAllergens: ["peanuts"],
    });
    const dish = {
      dietaryType: "veg",
      containsOnionGarlic: null,
      allergenConfidence: "unknown",
      keyIngredients: [],
      allergens: [],
    };
    const safety = evaluateDishSafety(dish, policy);
    const report = buildIngredientIntelligence(dish, policy, safety);

    expect(report.ingredientsAvailable).toBe(false);
    expect(report.keyIngredients).toEqual([]);
    expect(report.jainCompatibility.compatible).toBe(false);
    expect(report.jainCompatibility.status).toBe("unknown");
    expect(report.neverAssumeAllergenFreeNote).toContain(
      "Missing allergen data does NOT mean this dish is allergen-free",
    );
  });

  it("explains dietary conflict clearly when dish violates active preference", () => {
    const policy = resolveEffectivePolicy({
      dietaryPreference: "jain",
      excludeAllergens: [],
    });
    const dish = {
      dietaryType: "non_veg",
      containsOnionGarlic: true,
      allergenConfidence: "verified",
      keyIngredients: ["chicken", "tomatoes"],
      allergens: [],
    };
    const safety = evaluateDishSafety(dish, policy);
    const report = buildIngredientIntelligence(dish, policy, safety);

    expect(report.dietaryCompatibility.compatible).toBe(false);
    expect(report.dietaryCompatibility.explanation).toContain("conflicts");
    expect(report.jainCompatibility.compatible).toBe(false);
    expect(report.jainCompatibility.status).toBe("contains_onion_garlic");
  });
});
