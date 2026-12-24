"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Clock, Leaf, Search, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { RestaurantSearchResult } from "@/server/services/catalog-service";
import { EditorialPlaceholder } from "./editorial-placeholder";

const BUDGET_PRESETS = [250, 450, 800] as const;

export interface DiscoverExplorerProps {
  initialData: RestaurantSearchResult;
  initialCity?: City | null;
  initialDietary?: DietaryType | null;
  initialAllergens?: Allergen[];
  initialBudgetInr?: number | null;
}

export function DiscoverExplorer({
  initialData,
  initialCity = null,
  initialDietary = null,
  initialAllergens = [],
  initialBudgetInr = null,
}: DiscoverExplorerProps) {
  const [city, setCity] = React.useState<City | "">(initialCity ?? "");
  const [query, setQuery] = React.useState("");
  const [dietaryType, setDietaryType] = React.useState<DietaryType | "">(
    initialDietary ?? "",
  );
  const [excludeAllergens, setExcludeAllergens] = React.useState<Allergen[]>(
    initialAllergens,
  );
  const [maxPriceInr, setMaxPriceInr] = React.useState<number | "">(
    initialBudgetInr ?? "",
  );
  const [openOnly, setOpenOnly] = React.useState(false);
  const [offset, setOffset] = React.useState(0);

  const [data, setData] = React.useState<RestaurantSearchResult>(initialData);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const isFirstRender = React.useRef(true);

  const toggleAllergen = (allergen: Allergen) => {
    setOffset(0);
    setExcludeAllergens((prev) =>
      prev.includes(allergen)
        ? prev.filter((item) => item !== allergen)
        : [...prev, allergen],
    );
  };

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (city) params.set("city", city);
        if (query.trim()) params.set("q", query.trim());
        if (dietaryType) params.set("dietaryType", dietaryType);
        if (excludeAllergens.length > 0) {
          params.set("excludeAllergens", excludeAllergens.join(","));
        }
        if (maxPriceInr !== "" && Number(maxPriceInr) > 0) {
          params.set("maxPriceInr", String(maxPriceInr));
        }
        if (openOnly) params.set("openOnly", "true");
        params.set("limit", "12");
        params.set("offset", String(offset));

        const res = await fetch(`/api/v1/restaurants?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Failed to load restaurants.");
        }
        const json = (await res.json()) as { data: RestaurantSearchResult };
        setData(json.data);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          setError("Unable to refresh restaurants. Please try again.");
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [city, query, dietaryType, excludeAllergens, maxPriceInr, openOnly, offset]);

  const totalPages = Math.max(1, Math.ceil(data.total / data.limit));
  const currentPage = Math.floor(data.offset / data.limit) + 1;

  return (
    <div className="space-y-8">
      {/* Filter Tray */}
      <Card className="bg-surface-subtle/50">
        <CardContent className="space-y-5 p-5 sm:p-6">
          {/* City Switcher */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              City
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={city === "" ? "primary" : "secondary"}
                aria-pressed={city === ""}
                onClick={() => {
                  setOffset(0);
                  setCity("");
                }}
              >
                All 6 cities
              </Button>
              {CITIES.map((c) => (
                <Button
                  key={c}
                  size="sm"
                  variant={city === c ? "primary" : "secondary"}
                  aria-pressed={city === c}
                  onClick={() => {
                    setOffset(0);
                    setCity(c);
                  }}
                >
                  {CITY_LABELS[c]}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-5">
              <Input
                label="Search restaurants or dishes"
                placeholder="Dosa, biryani, Indiranagar, thali…"
                value={query}
                onChange={(e) => {
                  setOffset(0);
                  setQuery(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1.5 md:col-span-4">
              <label
                htmlFor="max-price-inr"
                className="block text-sm font-medium text-ink-primary"
              >
                Max price per dish (INR)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="max-price-inr"
                  type="number"
                  min={50}
                  max={5000}
                  step={50}
                  placeholder="Any"
                  value={maxPriceInr}
                  onChange={(e) => {
                    setOffset(0);
                    setMaxPriceInr(e.target.value === "" ? "" : Number(e.target.value));
                  }}
                  className="min-h-11 w-full rounded-xl border border-border-hairline bg-surface-card px-3.5 py-2 text-sm font-mono text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
                />
                {maxPriceInr !== "" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setOffset(0);
                      setMaxPriceInr("");
                    }}
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={maxPriceInr === preset}
                    onClick={() => {
                      setOffset(0);
                      setMaxPriceInr(maxPriceInr === preset ? "" : preset);
                    }}
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-xs transition-colors ${
                      maxPriceInr === preset
                        ? "border-accent-primary bg-accent-primary text-white"
                        : "border-border-hairline bg-surface-card text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    ≤ ₹{preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center md:col-span-3 md:pb-1">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-primary">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => {
                    setOffset(0);
                    setOpenOnly(e.target.checked);
                  }}
                  className="h-4 w-4 rounded border-border-hairline accent-accent-primary"
                />
                <span>Open now only</span>
              </label>
            </div>
          </div>

          {/* Dietary */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Dietary preference
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={dietaryType === "" ? "primary" : "secondary"}
                aria-pressed={dietaryType === ""}
                onClick={() => {
                  setOffset(0);
                  setDietaryType("");
                }}
              >
                Any
              </Button>
              {DIETARY_TYPES.map((dt) => (
                <Button
                  key={dt}
                  size="sm"
                  variant={dietaryType === dt ? "primary" : "secondary"}
                  aria-pressed={dietaryType === dt}
                  onClick={() => {
                    setOffset(0);
                    setDietaryType(dt);
                  }}
                >
                  {DIETARY_LABELS[dt]}
                </Button>
              ))}
            </div>
          </div>

          {/* Allergen exclusions */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Exclude allergens
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ALLERGENS.map((allergen) => {
                const active = excludeAllergens.includes(allergen);
                return (
                  <button
                    key={allergen}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleAllergen(allergen)}
                    className={`min-h-9 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary ${
                      active
                        ? "border-accent-warm bg-safety-warn-bg text-safety-warn"
                        : "border-border-hairline bg-surface-card text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    {active ? "✕ " : ""}
                    {ALLERGEN_LABELS[allergen]}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Active Policy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-secondary">
        <p>
          Showing{" "}
          <span className="font-mono font-semibold text-ink-primary">
            {data.total}
          </span>{" "}
          restaurant{data.total === 1 ? "" : "s"} · Active policy:{" "}
          <span className="font-medium text-ink-primary">
            {DIETARY_LABELS[data.effectivePolicy.dietaryType]}
          </span>
          {data.effectivePolicy.excludeAllergens.length > 0 ? (
            <>
              {" "}
              · Excluding{" "}
              <span className="font-medium text-safety-warn">
                {data.effectivePolicy.excludeAllergens
                  .map((a) => ALLERGEN_LABELS[a])
                  .join(", ")}
              </span>
            </>
          ) : null}
        </p>
        {loading ? (
          <span className="font-mono text-xs text-accent-primary">Updating…</span>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-safety-block/30 bg-safety-block-bg px-4 py-3 text-sm text-safety-block"
        >
          {error}
        </div>
      ) : null}

      {data.items.length === 0 ? (
        <Card className="p-10 text-center">
          <Search className="mx-auto h-8 w-8 text-ink-secondary/60" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-medium text-ink-primary">
            No safe matches found
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
            Try relaxing your keyword, max price per dish, or city filter. Your
            saved dietary and allergen guardrails remain enforced server-side.
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((r) => (
            <Link
              key={r.id}
              href={`/restaurants/${r.slug}`}
              data-cursor="restaurant"
              className="group flex flex-col rounded-2xl border border-border-hairline bg-surface-card p-4 transition-all duration-200 hover:border-accent-coral hover:shadow-[0_16px_36px_-18px_rgba(33,19,33,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral"
            >
              {r.imagePath ? (
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border-hairline bg-surface-subtle">
                  <Image
                    src={r.imagePath}
                    alt={`${r.name} in ${r.locality}, ${CITY_LABELS[r.city as City] ?? r.city}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <EditorialPlaceholder
                  name={r.name}
                  subtitle={r.cuisineTags[0]}
                  className="aspect-[16/10] w-full"
                />
              )}
              <div className="mt-4 flex flex-1 flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-medium tracking-[-0.015em] text-ink-primary group-hover:text-accent-primary">
                      {r.name}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      {r.locality} · {CITY_LABELS[r.city as City] ?? r.city}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-xs font-medium text-ink-primary">
                    <Star className="h-3 w-3 fill-accent-warm text-accent-warm" aria-hidden="true" />
                    {r.rating.toFixed(1)}
                  </span>
                </div>

                <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                  {r.description}
                </p>

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                  {r.supportsJain ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-diet-jain/30 bg-diet-jain/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-diet-jain">
                      <Leaf className="h-2.5 w-2.5" aria-hidden="true" />
                      Jain friendly
                    </span>
                  ) : null}
                  {!r.isOpen ? (
                    <span className="rounded-full border border-border-hairline bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                      Closed
                    </span>
                  ) : null}
                  {r.needsVerificationCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent-warm/30 bg-safety-warn-bg px-2 py-0.5 text-[10px] font-medium text-safety-warn">
                      <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                      {r.needsVerificationCount} unverified
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center justify-between border-t border-border-hairline pt-2.5 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {r.avgPrepMinutes} min
                  </span>
                  <span className="font-mono text-ink-primary">
                    {r.safeDishCount} safe dish{r.safeDishCount === 1 ? "" : "es"}
                    {r.minSafePricePaise !== null
                      ? ` · from ${formatInr(r.minSafePricePaise)}`
                      : ""}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - data.limit))}
          >
            Previous
          </Button>
          <span className="font-mono text-xs text-ink-secondary">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={offset + data.limit >= data.total}
            onClick={() => setOffset(offset + data.limit)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
