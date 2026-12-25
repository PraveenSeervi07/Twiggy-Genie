"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, ShoppingBag, Sparkles } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ALLERGENS,
  ALLERGEN_LABELS,
  CITIES,
  CITY_LABELS,
  DIETARY_TYPES,
  DIETARY_LABELS,
  formatInr,
  type Allergen,
  type City,
  type DietaryType,
} from "@/lib/domain/catalog";
import type {
  BudgetOptimizerResult,
  OptimizedComboDto,
} from "@/server/services/budget-optimizer-service";

export function BudgetOptimizerClient({
  initialResult,
  initialCity,
  initialDietary,
  initialAllergens,
  initialBudgetInr,
}: {
  initialResult: BudgetOptimizerResult;
  initialCity: City | null;
  initialDietary: DietaryType;
  initialAllergens: Allergen[];
  initialBudgetInr: number;
}) {
  const router = useRouter();
  const [budgetInr, setBudgetInr] = React.useState(String(initialBudgetInr));
  const [city, setCity] = React.useState<City | "">(initialCity ?? "");
  const [dietaryType, setDietaryType] = React.useState<DietaryType>(initialDietary);
  const [excludeAllergens, setExcludeAllergens] =
    React.useState<Allergen[]>(initialAllergens);
  const [mealSize, setMealSize] = React.useState(2);

  const [result, setResult] = React.useState<BudgetOptimizerResult>(initialResult);
  const [loading, setLoading] = React.useState(false);
  const [addingComboKey, setAddingComboKey] = React.useState<string | null>(null);
  const [pendingConflictCombo, setPendingConflictCombo] =
    React.useState<OptimizedComboDto | null>(null);
  const [addedSuccess, setAddedSuccess] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const toggleAllergen = (a: Allergen) => {
    setExcludeAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
    );
  };

  async function handleOptimize(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setAddedSuccess(null);

    try {
      const res = await fetch("/api/v1/budget-optimizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budgetInr: Math.round(Number(budgetInr)),
          ...(city ? { city } : {}),
          dietaryType,
          excludeAllergens,
          mealSize,
          includeBeverageOrDessert: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: BudgetOptimizerResult;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to optimize meal combinations.");
        return;
      }
      setResult(json.data);
    } catch {
      setError("Network error running budget optimizer.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddComboToCart(
    combo: OptimizedComboDto,
    replaceCartIfDifferentRestaurant = false,
  ) {
    setAddingComboKey(combo.restaurant.id);
    setPendingConflictCombo(null);
    setError(null);
    setAddedSuccess(null);

    try {
      for (let idx = 0; idx < combo.items.length; idx++) {
        const item = combo.items[idx]!;
        const res = await fetch("/api/v1/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dishId: item.dishId,
            quantity: 1,
            replaceCartIfDifferentRestaurant:
              idx === 0 ? replaceCartIfDifferentRestaurant : false,
          }),
        });

        if (res.status === 401) {
          router.push("/auth/sign-in?returnTo=/optimizer");
          return;
        }

        const body = (await res.json().catch(() => ({}))) as {
          error?: { code?: string; message?: string };
        };

        if (!res.ok) {
          if (body.error?.code === "RESTAURANT_CONFLICT" && idx === 0) {
            setPendingConflictCombo(combo);
            return;
          }
          setError(body.error?.message ?? "Unable to add combination to cart.");
          return;
        }
      }

      setAddedSuccess(
        `Added ${combo.items.length} dish(es) from ${combo.restaurant.name} to your cart.`,
      );
      router.refresh();
    } catch {
      setError("Network error adding combination to cart.");
    } finally {
      setAddingComboKey(null);
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent-warm" aria-hidden="true" />
            <span>Meal Budget Constraints</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleOptimize} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Target item budget (INR)"
                type="number"
                min={50}
                max={25000}
                step={50}
                value={budgetInr}
                onChange={(e) => setBudgetInr(e.target.value)}
                required
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="opt-city"
                  className="block text-sm font-medium text-ink-primary"
                >
                  City
                </label>
                <select
                  id="opt-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value as City | "")}
                  className="min-h-11 w-full rounded-xl border border-border-hairline bg-surface-card px-3.5 text-sm text-ink-primary"
                >
                  <option value="">All 6 cities</option>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {CITY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="opt-size"
                  className="block text-sm font-medium text-ink-primary"
                >
                  Max dishes in combo
                </label>
                <select
                  id="opt-size"
                  value={mealSize}
                  onChange={(e) => setMealSize(Number(e.target.value))}
                  className="min-h-11 w-full rounded-xl border border-border-hairline bg-surface-card px-3.5 text-sm text-ink-primary"
                >
                  <option value={1}>1 dish (solo)</option>
                  <option value={2}>Up to 2 dishes (main + side/drink)</option>
                  <option value={3}>Up to 3 dishes (complete meal)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Dietary preference
              </p>
              <div className="flex flex-wrap gap-2">
                {DIETARY_TYPES.map((dt) => (
                  <Button
                    key={dt}
                    type="button"
                    size="sm"
                    variant={dietaryType === dt ? "primary" : "secondary"}
                    onClick={() => setDietaryType(dt)}
                  >
                    {DIETARY_LABELS[dt]}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Exclude allergens
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGENS.map((a) => {
                  const active = excludeAllergens.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleAllergen(a)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-accent-warm bg-safety-warn-bg text-safety-warn"
                          : "border-border-hairline bg-surface-card text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      {active ? "✕ " : ""}
                      {ALLERGEN_LABELS[a]}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Optimizing…</span>
                </>
              ) : (
                "Find budget combinations"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-safety-block/30 bg-safety-block-bg p-4 text-sm text-safety-block"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {addedSuccess ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-coral/35 bg-accent-coral/12 p-4 text-sm text-ink-primary"
        >
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {addedSuccess}
          </span>
          <Link
            href="/cart"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Review cart &amp; preview
          </Link>
        </div>
      ) : null}

      {result.combinations.length === 0 ? (
        <Card className="p-8 text-center">
          <h2 className="font-display text-2xl font-medium text-ink-primary">
            No combination fits within {formatInr(result.targetBudgetPaise)}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-ink-secondary">
            {result.emptyReason ??
              "Try increasing your target budget or relaxing optional filters."}
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {result.combinations.map((combo) => (
            <Card key={combo.restaurant.id}>
              <CardContent className="flex h-full flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-ink-secondary">
                      {combo.restaurant.locality} ·{" "}
                      {CITY_LABELS[combo.restaurant.city as City] ?? combo.restaurant.city}
                    </p>
                    <h2 className="font-display text-2xl font-medium text-ink-primary">
                      <Link
                        href={`/restaurants/${combo.restaurant.slug}`}
                        className="hover:text-accent-primary"
                      >
                        {combo.restaurant.name}
                      </Link>
                    </h2>
                  </div>
                  <span className="rounded-full bg-accent-primary px-2.5 py-1 font-mono text-xs font-semibold text-[var(--theme-on-accent)]">
                    Match {combo.avgMatchScore}/100
                  </span>
                </div>

                <ul className="divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface-canvas px-3.5 text-sm">
                  {combo.items.map((item) => (
                    <li
                      key={item.dishId}
                      className="flex items-center justify-between py-2.5"
                    >
                      <span>{item.dishName}</span>
                      <span className="font-mono font-medium text-ink-primary">
                        {formatInr(item.pricePaise)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1 text-xs text-ink-secondary">
                  <div className="flex justify-between font-medium text-ink-primary">
                    <span>Items subtotal</span>
                    <span className="font-mono">
                      {formatInr(combo.itemsSubtotalPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Est. checkout total (incl. 5% GST &amp; fees)</span>
                    <span className="font-mono">
                      {formatInr(combo.orderPricing.totalPaise)}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-ink-secondary">
                  {combo.explanation}
                </p>

                <div className="mt-auto pt-2">
                  {pendingConflictCombo?.restaurant.id === combo.restaurant.id ? (
                    <div
                      role="alertdialog"
                      aria-label="Replace existing cart items"
                      className="space-y-3 rounded-xl border border-accent-warm/45 bg-safety-warn-bg p-3.5 text-xs text-safety-warn"
                    >
                      <p className="font-medium">
                        Your cart holds items from another restaurant. Replace
                        cart with {combo.restaurant.name}&apos;s combo?
                      </p>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={addingComboKey === combo.restaurant.id}
                          onClick={() => setPendingConflictCombo(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="warm"
                          disabled={addingComboKey === combo.restaurant.id}
                          onClick={() => handleAddComboToCart(combo, true)}
                        >
                          Replace cart
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      disabled={addingComboKey === combo.restaurant.id}
                      onClick={() => handleAddComboToCart(combo)}
                      className="w-full"
                    >
                      {addingComboKey === combo.restaurant.id ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Adding to cart…</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                          <span>Add combination to cart</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
