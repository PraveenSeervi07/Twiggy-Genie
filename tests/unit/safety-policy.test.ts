import { describe, expect, it } from "vitest";
import { formatInr, inrToPaise } from "@/lib/domain/catalog";
import {
  evaluateDishSafety,
  getAllowedDietaryTypes,
  getStrictestDietary,
  resolveEffectivePolicy,
} from "@/server/services/safety-policy";

describe("catalog domain helpers", () => {
  it("converts INR to exact integer paise and formats INR cleanly", () => {
    expect(inrToPaise(2000)).toBe(200_000);
    expect(inrToPaise(249.5)).toBe(24_950);
    expect(formatInr(200_000)).toBe("₹2,000");
    expect(formatInr(24_950)).toBe("₹249.50");
  });
});

describe("safety policy engine", () => {
  it("enforces strict dietary hierarchy", () => {
    expect(getAllowedDietaryTypes("jain")).toEqual(["jain"]);
    expect(getAllowedDietaryTypes("veg")).toEqual(["jain", "veg"]);
    expect(getAllowedDietaryTypes("eggetarian")).toEqual([
      "jain",
      "veg",
      "eggetarian",
    ]);
    expect(getAllowedDietaryTypes("non_veg")).toEqual([
      "jain",
      "veg",
      "eggetarian",
      "non_veg",
    ]);
  });

  it("intersects saved profile with stricter overrides and never weakens safety", () => {
    expect(getStrictestDietary("jain", "non_veg")).toBe("jain");
    expect(getStrictestDietary("veg", "jain")).toBe("jain");

    const policy = resolveEffectivePolicy(
      { dietaryPreference: "jain", excludeAllergens: ["peanuts"] },
      { dietaryType: "non_veg", excludeAllergens: ["dairy"] },
    );

    expect(policy.dietaryType).toBe("jain");
    expect(policy.excludeAllergens).toEqual(["dairy", "peanuts"]);
  });

  it("blocks Jain dishes when containsOnionGarlic is true or null", () => {
    const policy = resolveEffectivePolicy({ dietaryPreference: "jain" });

    expect(
      evaluateDishSafety(
        {
          dietaryType: "jain",
          containsOnionGarlic: false,
          allergenConfidence: "verified",
          allergens: [],
        },
        policy,
      ).status,
    ).toBe("safe");

    expect(
      evaluateDishSafety(
        {
          dietaryType: "jain",
          containsOnionGarlic: true,
          allergenConfidence: "verified",
          allergens: [],
        },
        policy,
      ).status,
    ).toBe("blocked_dietary");

    expect(
      evaluateDishSafety(
        {
          dietaryType: "jain",
          containsOnionGarlic: null,
          allergenConfidence: "verified",
          allergens: [],
        },
        policy,
      ).status,
    ).toBe("blocked_dietary");
  });

  it("blocks matching allergens and flags unknown confidence as needs_verification", () => {
    const withExclusions = resolveEffectivePolicy({
      dietaryPreference: "non_veg",
      excludeAllergens: ["peanuts"],
    });

    const containsRes = evaluateDishSafety(
      {
        dietaryType: "veg",
        containsOnionGarlic: true,
        allergenConfidence: "verified",
        allergens: [{ allergen: "peanuts", severity: "contains" }],
      },
      withExclusions,
    );
    expect(containsRes.status).toBe("blocked_allergen");
    expect(containsRes.matchedAllergens).toEqual(["peanuts"]);

    const mayContainRes = evaluateDishSafety(
      {
        dietaryType: "veg",
        containsOnionGarlic: true,
        allergenConfidence: "declared",
        allergens: [{ allergen: "peanuts", severity: "may_contain" }],
      },
      withExclusions,
    );
    expect(mayContainRes.status).toBe("blocked_allergen");

    const unknownRes = evaluateDishSafety(
      {
        dietaryType: "veg",
        containsOnionGarlic: true,
        allergenConfidence: "unknown",
        allergens: [],
      },
      withExclusions,
    );
    expect(unknownRes.status).toBe("needs_verification");

    const noExclusions = resolveEffectivePolicy({
      dietaryPreference: "non_veg",
      excludeAllergens: [],
    });
    expect(
      evaluateDishSafety(
        {
          dietaryType: "veg",
          containsOnionGarlic: true,
          allergenConfidence: "unknown",
          allergens: [],
        },
        noExclusions,
      ).status,
    ).toBe("safe");
  });
});
