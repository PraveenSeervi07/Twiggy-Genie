import { describe, expect, it } from "vitest";
import {
  computeFoodTransparencyScore,
  TRANSPARENCY_DISCLAIMER,
} from "@/server/services/food-transparency";
import {
  aggregateMenuFreshness,
  evaluateDataFreshness,
} from "@/server/services/data-freshness";

describe("food transparency score unit tests", () => {
  it("produces deterministic 100/100 score for complete metadata and includes disclaimer", () => {
    const input = {
      keyIngredients: ["Ragi", "Coconut", "Jaggery"],
      allergenConfidence: "verified" as const,
      dietaryType: "veg",
      containsOnionGarlic: false,
      prepMinutes: 20,
      description: "Steamed ragi dumplings with coconut and jaggery.",
    };
    const first = computeFoodTransparencyScore(input);
    const second = computeFoodTransparencyScore(input);
    expect(first).toEqual(second);
    expect(first.score).toBe(100);
    expect(first.disclaimer).toBe(TRANSPARENCY_DISCLAIMER);
  });

  it("never treats missing or unknown metadata as complete", () => {
    const report = computeFoodTransparencyScore({
      keyIngredients: [],
      allergenConfidence: "unknown",
      dietaryType: "veg",
      containsOnionGarlic: null,
      prepMinutes: null,
      description: "Short",
    });
    expect(report.score).toBe(10);
    expect(report.breakdown.find((b) => b.key === "allergens")?.status).toBe("unknown");
    expect(report.breakdown.find((b) => b.key === "ingredients")?.status).toBe("missing");
  });
});

describe("data freshness indicator unit tests", () => {
  const now = new Date("2026-12-24T12:00:00Z");

  it("classifies missing or invalid timestamps as Unknown, never Fresh", () => {
    expect(evaluateDataFreshness(null, now, 168).state).toBe("unknown");
    expect(evaluateDataFreshness("not-a-date", now, 168).state).toBe("unknown");
  });

  it("classifies fresh vs stale boundaries accurately", () => {
    const freshDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const staleDate = new Date(now.getTime() - 200 * 60 * 60 * 1000);

    expect(evaluateDataFreshness(freshDate, now, 168).state).toBe("fresh");
    expect(evaluateDataFreshness(staleDate, now, 168).state).toBe("stale");

    const menuAgg = aggregateMenuFreshness([freshDate, staleDate], now, 168);
    expect(menuAgg.state).toBe("stale");
  });
});
