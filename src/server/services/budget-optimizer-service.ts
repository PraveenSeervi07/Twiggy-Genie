import { prisma } from "@/server/db";
import {
  DIETARY_LABELS,
  formatInr,
  inrToPaise,
} from "@/lib/domain/catalog";
import { calculateOrderPricing, type OrderPricingBreakdown } from "@/lib/domain/pricing";
import type { BudgetOptimizerInput } from "@/server/validation/differentiators";
import { scoreDish } from "./recommendation-service";
import {
  evaluateDishSafety,
  resolveEffectivePolicy,
  type SafetyPolicy,
  type SafetyProfile,
} from "./safety-policy";

export interface OptimizerDishItem {
  dishId: string;
  dishSlug: string;
  dishName: string;
  category: string;
  pricePaise: number;
  dietaryType: string;
  allergenConfidence: string;
  matchScore: number;
}

export interface OptimizedComboDto {
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
    rating: number;
    avgPrepMinutes: number;
  };
  items: OptimizerDishItem[];
  itemsSubtotalPaise: number;
  remainingBudgetPaise: number;
  orderPricing: OrderPricingBreakdown;
  avgMatchScore: number;
  explanation: string;
}

export interface BudgetOptimizerResult {
  targetBudgetPaise: number;
  effectivePolicy: SafetyPolicy;
  combinations: OptimizedComboDto[];
  emptyReason: string | null;
}

const CORE_CATEGORIES = new Set(["mains", "rice", "combos"]);
const SIDE_CATEGORIES = new Set(["starters", "breads", "beverages", "desserts"]);

export async function optimizeBudgetMeal(
  input: BudgetOptimizerInput,
  userProfile?: Partial<SafetyProfile> | null,
): Promise<BudgetOptimizerResult> {
  const effectivePolicy = resolveEffectivePolicy(userProfile, {
    dietaryType: input.dietaryType ?? null,
    excludeAllergens: input.excludeAllergens ?? null,
  });

  const targetBudgetPaise = inrToPaise(input.budgetInr);

  const restaurants = await prisma.restaurant.findMany({
    where: {
      isOpen: true,
      ...(input.city ? { city: input.city } : {}),
      ...(input.restaurantSlug ? { slug: input.restaurantSlug } : {}),
    },
    include: {
      dishes: {
        where: { isAvailable: true },
        include: {
          allergens: {
            select: { allergen: true, severity: true, source: true },
          },
        },
        orderBy: { pricePaise: "asc" },
      },
    },
  });

  if (restaurants.length === 0) {
    return {
      targetBudgetPaise,
      effectivePolicy,
      combinations: [],
      emptyReason: "No open restaurants matched your city or restaurant filter.",
    };
  }

  let cheapestSafeDishPaise: number | null = null;
  const candidates: Array<{
    combo: OptimizedComboDto;
    rankScore: number;
  }> = [];

  for (const restaurant of restaurants) {
    const safeDishes: Array<{
      dishId: string;
      dishSlug: string;
      dishName: string;
      category: string;
      pricePaise: number;
      dietaryType: string;
      allergenConfidence: string;
      matchScore: number;
    }> = [];

    for (const d of restaurant.dishes) {
      if (d.pricePaise <= 0) continue;
      const safety = evaluateDishSafety(d, effectivePolicy);
      // Strictly exclude blocked AND unknown-unverified dishes from optimizer
      if (safety.status !== "safe") continue;

      if (cheapestSafeDishPaise === null || d.pricePaise < cheapestSafeDishPaise) {
        cheapestSafeDishPaise = d.pricePaise;
      }

      if (d.pricePaise > targetBudgetPaise) continue;

      const scored = scoreDish({
        dish: d,
        restaurant,
        safety,
        policy: effectivePolicy,
        maxPricePaise: targetBudgetPaise,
      });

      safeDishes.push({
        dishId: d.id,
        dishSlug: d.slug,
        dishName: d.name,
        category: d.category,
        pricePaise: d.pricePaise,
        dietaryType: d.dietaryType,
        allergenConfidence: d.allergenConfidence,
        matchScore: scored.score,
      });
    }

    if (safeDishes.length === 0) continue;

    // Limit candidate pool per restaurant to keep combinatorics deterministic & fast
    const pool = safeDishes.slice(0, 8);
    const desiredSize = Math.min(input.mealSize, pool.length);

    const combosForRestaurant: OptimizedComboDto[] = [];

    const evaluateSet = (selected: OptimizerDishItem[]) => {
      const subtotal = selected.reduce((sum, item) => sum + item.pricePaise, 0);
      if (subtotal > targetBudgetPaise) return;

      const categories = new Set(selected.map((s) => s.category));
      const hasCore = selected.some((s) => CORE_CATEGORIES.has(s.category));
      const hasSide = selected.some((s) => SIDE_CATEGORIES.has(s.category));
      const avgMatchScore = Math.round(
        selected.reduce((sum, s) => sum + s.matchScore, 0) / selected.length,
      );

      const orderPricing = calculateOrderPricing(
        selected.map((s) => ({ unitPricePaise: s.pricePaise, quantity: 1 })),
        {
          packagingFeePaise: restaurant.packagingFeePaise,
          deliveryFeePaise: restaurant.deliveryFeePaise,
        },
      );

      const varietyBonus = categories.size * 6 + (hasCore ? 8 : 0) + (hasSide && input.includeBeverageOrDessert ? 5 : 0);
      const utilizationRatio = subtotal / targetBudgetPaise;
      const utilizationBonus = Math.round(utilizationRatio * 10);
      const rankScore = avgMatchScore + varietyBonus + utilizationBonus;

      const explanation = [
        `${selected.length} ${DIETARY_LABELS[effectivePolicy.dietaryType]} dish(es) totaling ${formatInr(subtotal)} (under ${formatInr(targetBudgetPaise)} item budget)`,
        hasCore ? "includes a filling main/rice/combo" : "light selection",
        `estimated full checkout total ${formatInr(orderPricing.totalPaise)} incl. fees & 5% GST`,
      ].join("; ") + ".";

      combosForRestaurant.push({
        restaurant: {
          id: restaurant.id,
          slug: restaurant.slug,
          name: restaurant.name,
          city: restaurant.city,
          locality: restaurant.locality,
          rating: restaurant.rating,
          avgPrepMinutes: restaurant.avgPrepMinutes,
        },
        items: selected,
        itemsSubtotalPaise: subtotal,
        remainingBudgetPaise: targetBudgetPaise - subtotal,
        orderPricing,
        avgMatchScore,
        explanation,
      });

      candidates.push({ combo: combosForRestaurant[combosForRestaurant.length - 1]!, rankScore });
    };

    // 1-item combos
    for (let i = 0; i < pool.length; i++) {
      evaluateSet([pool[i]!]);
    }
    // 2-item combos
    if (desiredSize >= 2) {
      for (let i = 0; i < pool.length; i++) {
        for (let j = i + 1; j < pool.length; j++) {
          evaluateSet([pool[i]!, pool[j]!]);
        }
      }
    }
    // 3-item combos
    if (desiredSize >= 3) {
      for (let i = 0; i < pool.length; i++) {
        for (let j = i + 1; j < pool.length; j++) {
          for (let k = j + 1; k < pool.length; k++) {
            evaluateSet([pool[i]!, pool[j]!, pool[k]!]);
          }
        }
      }
    }
  }

  // Deduplicate best combo per restaurant first so results span multiple kitchens cleanly
  const bestByRestaurant = new Map<string, { combo: OptimizedComboDto; rankScore: number }>();
  for (const entry of candidates) {
    const prev = bestByRestaurant.get(entry.combo.restaurant.id);
    if (
      !prev ||
      entry.rankScore > prev.rankScore ||
      (entry.rankScore === prev.rankScore &&
        entry.combo.itemsSubtotalPaise < prev.combo.itemsSubtotalPaise)
    ) {
      bestByRestaurant.set(entry.combo.restaurant.id, entry);
    }
  }

  const combinations = Array.from(bestByRestaurant.values())
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 5)
    .map((x) => x.combo);

  if (combinations.length === 0) {
    const reason =
      cheapestSafeDishPaise !== null
        ? `No safe dishes fit within ${formatInr(targetBudgetPaise)}. The lowest-priced safe dish matching your ${DIETARY_LABELS[effectivePolicy.dietaryType]} policy costs ${formatInr(cheapestSafeDishPaise)}.`
        : `No safe available dishes matched your ${DIETARY_LABELS[effectivePolicy.dietaryType]} and allergen policy.`;
    return {
      targetBudgetPaise,
      effectivePolicy,
      combinations: [],
      emptyReason: reason,
    };
  }

  return {
    targetBudgetPaise,
    effectivePolicy,
    combinations,
    emptyReason: null,
  };
}
