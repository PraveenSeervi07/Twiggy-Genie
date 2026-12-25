import type { Metadata } from "next";
import { BudgetOptimizerClient } from "@/components/optimizer/budget-optimizer-client";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { getCurrentUser } from "@/server/auth/session";
import { optimizeBudgetMeal } from "@/server/services/budget-optimizer-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Budget Optimizer",
};

export const dynamic = "force-dynamic";

export default async function OptimizerPage() {
  let user = null;
  let prefs = null;
  let defaultBudgetInr = 500;
  let defaultDietary: "veg" | "jain" | "eggetarian" | "non_veg" = "veg";
  let initialResult: Awaited<ReturnType<typeof optimizeBudgetMeal>> = {
    combinations: [],
    targetBudgetPaise: defaultBudgetInr * 100,
    effectivePolicy: {
      dietaryType: "veg",
      allowedDietaryTypes: ["jain", "veg"],
      excludeAllergens: [],
    },
    emptyReason: "Database storage is temporarily unavailable in this environment.",
  };

  try {
    user = await getCurrentUser();
    prefs = user ? await getUserPreferences(user.id) : null;
    defaultBudgetInr = prefs?.defaultBudgetInr ?? 500;
    defaultDietary = prefs?.dietaryPreference ?? "veg";

    initialResult = await optimizeBudgetMeal(
      {
        budgetInr: defaultBudgetInr,
        ...(prefs?.defaultCity ? { city: prefs.defaultCity } : {}),
        dietaryType: defaultDietary,
        excludeAllergens: prefs?.allergenExclusions ?? [],
        mealSize: 2,
        includeBeverageOrDessert: true,
      },
      prefs
        ? {
            dietaryPreference: prefs.dietaryPreference,
            excludeAllergens: prefs.allergenExclusions,
          }
        : null,
    );
  } catch {
    user = null;
  }

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Integer-Paise Meal Assembly"
        title="Meal Budget Optimizer"
        description="Assemble safe, policy-compliant meal combinations within your exact INR budget, then add your chosen combination to cart in one click."
        tone="sage"
        maxWidth="max-w-6xl"
      />
      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <BudgetOptimizerClient
          initialResult={initialResult}
          initialCity={prefs?.defaultCity ?? null}
          initialDietary={defaultDietary}
          initialAllergens={prefs?.allergenExclusions ?? []}
          initialBudgetInr={defaultBudgetInr}
        />
      </section>
    </div>
  );
}
