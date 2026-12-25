import { afterEach, describe, expect, it, vi } from "vitest";
import {
  detectConversationLanguage,
  extractPriorTurnContext,
  normalizeMultilingualText,
} from "@/server/ai/hinglish";
import { parseLocalIntent } from "@/server/ai/orchestrator";
import { MEMORY_CATEGORIES } from "@/server/services/food-memory-service";
import { scoreDish } from "@/server/services/recommendation-service";
import { resolveGroupSafetyPolicy } from "@/server/services/group-order-service";
import { formatSpeechError } from "@/components/concierge/voice-input-control";
import {
  canCancelOrder,
  canTransitionOrderStatus,
  getNextDemoStatus,
} from "@/lib/domain/orders";
import {
  clearWeatherCacheForTests,
  fetchCityWeather,
  getContextualFoodSummary,
  mapWmoCodeToWeather,
  resolveMealSlot,
} from "@/server/services/context-suggestions-service";

afterEach(() => {
  clearWeatherCacheForTests();
  vi.restoreAllMocks();
});

describe("Priority 1: Hinglish & Devanagari multilingual parsing", () => {
  it("detects English, Roman Hinglish, and Devanagari Hindi accurately", () => {
    expect(detectConversationLanguage("Find me a Jain dinner under ₹450 in Bengaluru")).toBe("english");
    expect(detectConversationLanguage("Yaar 300 ke andar koi achha veg dosa suggest karo")).toBe("hinglish");
    expect(detectConversationLanguage("मुझे जैन खाना चाहिए बिना प्याज लहसुन के")).toBe("devanagari");
  });

  it("normalizes Devanagari numerals and Hindi/Hinglish culinary constraints cleanly", () => {
    const devanagari = normalizeMultilingualText("बेंगलुरु में ३५० के अंदर बिना मूंगफली के जैन डोसा दिखाओ");
    expect(devanagari).toContain("bengaluru");
    expect(devanagari).toContain("350");
    expect(devanagari).toContain("jain");
    expect(devanagari).toContain("peanuts");
    expect(devanagari).toContain("dosa");

    const intent = parseLocalIntent("Mujhe Bengaluru mein Jain food chahiye, onion garlic bilkul nahi");
    expect(intent.language).toBe("hinglish");
    expect(intent.city).toBe("bengaluru");
    expect(intent.dietaryType).toBe("jain");
  });

  it("preserves prior conversation context across budget edits, menu requests, and cart additions", () => {
    const prior = extractPriorTurnContext(
      [{ role: "user", content: "Yaar 300 ke andar Bengaluru mein veg dosa suggest karo" }],
      [
        {
          kind: "recommendations",
          data: {
            items: [
              {
                dishId: "dish_dosa_1",
                dishName: "Jain Ghee Roast Dosa",
                pricePaise: 24_000,
                dietaryType: "jain",
                restaurant: {
                  slug: "sattvic-bistro-indiranagar",
                  name: "Sattvic Bistro",
                },
              },
            ],
          },
        },
      ],
    );

    const budgetIntent = parseLocalIntent("Actually budget 500 kar do", prior, null);
    expect(budgetIntent.action).toBe("recommend_dishes");
    expect(budgetIntent.maxPriceInr).toBe(500);
    expect(budgetIntent.city).toBe("bengaluru");
    expect(budgetIntent.query).toBe("dosa");

    const menuIntent = parseLocalIntent("Jo pehle dosa suggest kiya tha uska menu dikhao", prior, null);
    expect(menuIntent.action).toBe("get_menu");
    expect(menuIntent.restaurantSlug).toBe("sattvic-bistro-indiranagar");

    const addIntent = parseLocalIntent("Ismein se ek cart mein add kar do", prior, null);
    expect(addIntent.action).toBe("add_prior_to_cart");
    expect(addIntent.addTargetIndex).toBe(0);
  });

  it("asks one concise clarifying question when city, query, budget, and defaultCity are all absent", () => {
    const intent = parseLocalIntent("Yaar kuch khana suggest karo", undefined, null);
    expect(intent.action).toBe("clarify_ambiguous");
  });
});

describe("Priority 3: Advanced Preference Memory categories & safe scoring", () => {
  it("supports favorite cuisines, dishes, restaurants, spice, category, budget, delivery, and notes", () => {
    expect(MEMORY_CATEGORIES).toEqual([
      "cuisine",
      "dish",
      "restaurant",
      "spice",
      "category",
      "budget",
      "delivery",
      "note",
    ]);
  });

  it("scores dishes monotonically without ever fabricating missing metadata", () => {
    const scored = scoreDish({
      dish: {
        pricePaise: 24_000,
        dietaryType: "jain",
        containsOnionGarlic: false,
        allergenConfidence: "verified",
        prepMinutes: 15,
        isSignature: true,
      },
      restaurant: { rating: 4.8, avgPrepMinutes: 20, city: "bengaluru" },
      safety: { status: "safe", reasons: [], matchedAllergens: [], confidence: "verified" },
      policy: { dietaryType: "jain", allowedDietaryTypes: ["jain"], excludeAllergens: [] },
      maxPricePaise: 40_000,
    });
    expect(scored.score).toBeGreaterThanOrEqual(85);
    expect(scored.prepMinutesSource).toBe("dish");
  });
});

describe("Priority 4: Live Order Lifecycle transitions", () => {
  it("supports PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED and legacy confirmed path", () => {
    expect(getNextDemoStatus("placed")).toBe("accepted");
    expect(getNextDemoStatus("accepted")).toBe("preparing");
    expect(getNextDemoStatus("confirmed")).toBe("preparing");
    expect(getNextDemoStatus("preparing")).toBe("out_for_delivery");
    expect(getNextDemoStatus("out_for_delivery")).toBe("delivered");
    expect(getNextDemoStatus("delivered")).toBeNull();

    expect(canTransitionOrderStatus("placed", "accepted")).toBe(true);
    expect(canTransitionOrderStatus("accepted", "preparing")).toBe(true);
    expect(canTransitionOrderStatus("out_for_delivery", "delivered")).toBe(true);
    expect(canTransitionOrderStatus("delivered", "cancelled")).toBe(false);

    expect(canCancelOrder("placed")).toBe(true);
    expect(canCancelOrder("accepted")).toBe(true);
    expect(canCancelOrder("out_for_delivery")).toBe(false);
  });
});

describe("Priority 5: Voice input error handling", () => {
  it("maps browser speech recognition errors to accessible user guidance", () => {
    expect(formatSpeechError("not-allowed")).toMatch(/permission was denied/i);
    expect(formatSpeechError("no-speech")).toMatch(/No speech detected/i);
    expect(formatSpeechError("audio-capture")).toMatch(/No active microphone/i);
  });
});

describe("Priority 6: Collective Group Safety Policy union", () => {
  it("computes the strictest diet and full allergen exclusion union across all participants", () => {
    const collective = resolveGroupSafetyPolicy([
      { dietaryPreference: "non_veg", excludeAllergens: ["peanuts"] },
      { dietaryPreference: "jain", excludeAllergens: ["dairy", "peanuts"] },
      { dietaryPreference: "veg", excludeAllergens: ["gluten"] },
    ]);

    expect(collective.dietaryType).toBe("jain");
    expect(collective.allowedDietaryTypes).toEqual(["jain"]);
    expect(collective.excludeAllergens).toEqual(["dairy", "gluten", "peanuts"]);
  });
});

describe("Priority 7: Context-aware time & weather suggestions", () => {
  it("maps IST hours to realistic meal slots and WMO codes cleanly", () => {
    expect(resolveMealSlot(8).mealSlot).toBe("breakfast");
    expect(resolveMealSlot(13).mealSlot).toBe("lunch");
    expect(resolveMealSlot(17).mealSlot).toBe("evening_snacks");
    expect(resolveMealSlot(21).mealSlot).toBe("dinner");
    expect(resolveMealSlot(2).mealSlot).toBe("late_night");

    expect(mapWmoCodeToWeather(61, 24).category).toBe("rainy_humid");
    expect(mapWmoCodeToWeather(0, 34).category).toBe("warm_sunny");
    expect(mapWmoCodeToWeather(2, 18).category).toBe("cool_crisp");
  });

  it("caches Open-Meteo responses and degrades gracefully without inventing weather on failure", async () => {
    const okFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ current: { temperature_2m: 26.4, weather_code: 61 } }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const first = await fetchCityWeather("bengaluru", { fetchImpl: okFetch, nowMs: 1_000 });
    expect(first.available).toBe(true);
    expect(first.category).toBe("rainy_humid");
    expect(first.temperatureC).toBe(26.4);

    // Second call within TTL uses cache instead of repeating API call
    const second = await fetchCityWeather("bengaluru", { fetchImpl: okFetch, nowMs: 5_000 });
    expect(second.temperatureC).toBe(26.4);
    expect(okFetch).toHaveBeenCalledTimes(1);

    clearWeatherCacheForTests();
    const failFetch = vi.fn(async () => {
      throw new Error("Network down");
    }) as unknown as typeof fetch;

    const summary = await getContextualFoodSummary({
      city: "mumbai",
      now: new Date("2026-12-25T15:00:00Z"), // 20:30 IST -> dinner
      fetchImpl: failFetch,
    });
    expect(summary.mealSlot).toBe("dinner");
    expect(summary.weather.available).toBe(false);
    expect(summary.weather.temperatureC).toBeNull();
    expect(summary.subheadline).toMatch(/no weather data invented/i);
  });
});
