"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2, Scale } from "lucide-react";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import {
  AllergenConfidenceBadge,
  DietaryBadge,
} from "@/components/catalog/safety-badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInr } from "@/lib/domain/catalog";
import type { DishComparisonResult } from "@/server/services/dish-comparison-service";

export interface CompareClientProps {
  availableDishes: Array<{
    id: string;
    name: string;
    restaurantName: string;
    city: string;
    pricePaise: number;
  }>;
  initialComparison: DishComparisonResult | null;
  initialSelectedIds: string[];
}

export function CompareClient({
  availableDishes,
  initialComparison,
  initialSelectedIds,
}: CompareClientProps) {
  const [selectedIds, setSelectedIds] = React.useState<string[]>(initialSelectedIds);
  const [comparison, setComparison] = React.useState<DishComparisonResult | null>(
    initialComparison,
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toggleDish = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  async function runCompare() {
    if (selectedIds.length < 2) {
      setError("Select at least 2 dishes to compare.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/dishes/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishIds: selectedIds }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: DishComparisonResult;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to compare dishes.");
        return;
      }
      setComparison(json.data);
    } catch {
      setError("Network error running comparison.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-accent-coral" aria-hidden="true" />
            <span>Select 2–3 dishes to compare</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {availableDishes.map((d) => {
              const active = selectedIds.includes(d.id);
              const disabled = !active && selectedIds.length >= 3;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => toggleDish(d.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                    active
                      ? "border-accent-primary bg-accent-primary font-semibold text-[var(--theme-on-accent)]"
                      : "glass-pill text-ink-primary hover:bg-surface-subtle"
                  }`}
                >
                  {active ? "✓ " : "+ "}
                  {d.name} · {d.restaurantName} ({formatInr(d.pricePaise)})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="md"
              disabled={loading || selectedIds.length < 2}
              onClick={runCompare}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Comparing…</span>
                </>
              ) : (
                `Compare ${selectedIds.length} dish${selectedIds.length === 1 ? "" : "es"}`
              )}
            </Button>
            <Link
              href="/optimizer"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Open Budget Optimizer
            </Link>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-safety-block/30 bg-safety-block-bg p-3 text-xs text-safety-block"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {comparison ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-border-hairline bg-surface-subtle/60 px-4 py-3 text-sm text-ink-primary">
            {comparison.summary}
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {comparison.dishes.map((dish) => {
              const isBest = dish.dishId === comparison.bestSafeDishId;
              return (
                <Card
                  key={dish.dishId}
                  className={
                    isBest ? "border-accent-coral ring-1 ring-accent-coral/25" : ""
                  }
                >
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {isBest ? (
                          <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-accent-primary px-2.5 py-0.5 text-[11px] font-semibold text-[var(--theme-on-accent)]">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Best Safe Match
                          </span>
                        ) : null}
                        <h2 className="font-display text-xl font-medium text-ink-primary">
                          <Link
                            href={`/restaurants/${dish.restaurant.slug}`}
                            className="hover:text-accent-coral"
                          >
                            {dish.dishName}
                          </Link>
                        </h2>
                        <p className="text-xs text-ink-secondary">
                          {dish.restaurant.name} · {dish.restaurant.locality}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-border-hairline bg-surface-subtle px-2.5 py-1 font-mono text-xs font-semibold text-ink-primary">
                        {dish.matchScore}/100
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <DietaryBadge type={dish.dietaryType} />
                      <AllergenConfidenceBadge confidence={dish.allergenConfidence} />
                    </div>

                    <dl className="space-y-2 border-y border-border-hairline py-3 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-ink-secondary">Price</dt>
                        <dd className="font-mono font-semibold text-ink-primary">
                          {formatInr(dish.pricePaise)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-ink-secondary">Prep time</dt>
                        <dd className="font-mono text-ink-primary">
                          {dish.prepMinutesNote}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-ink-secondary">Safety status</dt>
                        <dd className="font-medium text-ink-primary">
                          {dish.safety.status.replaceAll("_", " ")}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-secondary">Allergens</dt>
                        <dd className="text-right text-ink-primary">
                          {dish.allergens.length > 0
                            ? dish.allergens.map((a) => a.label).join(", ")
                            : dish.allergenConfidence === "unknown"
                              ? "Unknown"
                              : "None listed"}
                        </dd>
                      </div>
                    </dl>

                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold text-ink-primary">Score explanation</p>
                      <ul className="space-y-1 text-ink-secondary">
                        {dish.scoreReasons.map((reason, idx) => (
                          <li key={idx}>• {reason}</li>
                        ))}
                      </ul>
                    </div>

                    {dish.unavailableFields.length > 0 ? (
                      <div className="rounded-lg border border-accent-warm/30 bg-safety-warn-bg/60 p-2.5 text-[11px] text-safety-warn">
                        <p className="flex items-center gap-1 font-semibold">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>Missing / unverified data</span>
                        </p>
                        <p className="mt-0.5">{dish.unavailableFields.join("; ")}</p>
                      </div>
                    ) : null}

                    <div className="mt-auto pt-2">
                      <AddToCartButton
                        dishId={dish.dishId}
                        dishName={dish.dishName}
                        isRestaurantOpen={dish.restaurant.isOpen}
                        isAvailable={dish.isAvailable}
                        safetyStatus={dish.safety.status}
                        safetyReasons={dish.safety.reasons}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
