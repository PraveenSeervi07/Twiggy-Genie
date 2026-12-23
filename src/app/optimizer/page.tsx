import type { Metadata } from "next";
import { BudgetOptimizerClient } from "@/components/optimizer/budget-optimizer-client";
import { getCurrentUser } from "@/server/auth/session";
import { optimizeBudgetMeal } from "@/server/services/budget-optimizer-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Budget Optimizer",
};

export const dynamic = "force-dynamic";

export default async function OptimizerPage() {
  const user = await getCurrentUser();
  const prefs = user ? await getUserPreferences(user.id) : null;
  const defaultBudgetInr = prefs?.defaultBudgetInr ?? 500;
  const defaultDietary = prefs?.dietaryPreference ?? "veg";

  const initialResult = await optimizeBudgetMeal(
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

  return (
    <section className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-warm">
          Integer-Paise Meal Assembly
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
          Meal Budget Optimizer
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary">
          Assemble safe, policy-compliant meal combinations within your INR
          budget, then add your chosen combination to cart in one click.
        </p>
      </div>

      <BudgetOptimizerClient
        initialResult={initialResult}
        initialCity={prefs?.defaultCity ?? null}
        initialDietary={defaultDietary}
        initialAllergens={prefs?.allergenExclusions ?? []}
        initialBudgetInr={defaultBudgetInr}
      />
    </section>
  );
}
