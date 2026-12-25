"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Compass,
  MapPin,
  Sparkles,
  Sprout,
  Star,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatInr, type City } from "@/lib/domain/catalog";

export interface AtlasKitchenSummary {
  id: string;
  slug: string;
  name: string;
  locality: string;
  rating: number;
  avgPrepMinutes: number;
  supportsJain: boolean;
  isOpen: boolean;
  imagePath: string | null;
  signatureDish: {
    name: string;
    pricePaise: number;
    dietaryType: string;
  } | null;
}

export interface AtlasCityEntry {
  city: City;
  label: string;
  regionSubtitle: string;
  culinaryHeritage: string;
  signatureFlavors: readonly string[];
  mapX: number;
  mapY: number;
  kitchens: AtlasKitchenSummary[];
}

export function RegionalAtlasExplorer({
  cities,
}: {
  cities: readonly AtlasCityEntry[];
}) {
  const [selectedCity, setSelectedCity] = React.useState<City>(
    cities[0]?.city ?? "bengaluru",
  );

  const active =
    cities.find((c) => c.city === selectedCity) ?? cities[0]!;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      {/* Interactive Geographic Map Stage */}
      <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:col-span-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-saffron">
              Interactive Map · 6 Culinary Hubs
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-primary">
              Select a city node
            </h2>
          </div>
          <Compass className="h-5 w-5 text-accent-coral" aria-hidden="true" />
        </div>

        <div className="glass-card relative mx-auto aspect-[4/4.6] max-w-sm rounded-2xl p-4">
          {/* Stylized India Silhouette SVG */}
          <svg
            viewBox="0 0 360 410"
            aria-hidden="true"
            className="h-full w-full"
          >
            <defs>
              <radialGradient id="atlas-glow" cx="50%" cy="48%" r="55%">
                <stop offset="0%" stopColor="rgba(241, 199, 91, 0.16)" />
                <stop offset="100%" stopColor="rgba(241, 199, 91, 0)" />
              </radialGradient>
            </defs>
            <circle cx="180" cy="205" r="165" fill="url(#atlas-glow)" />
            <path
              d="M158 24 L196 32 L212 66 L246 92 L292 108 L322 142 L294 176 L262 198 L244 236 L206 292 L182 356 L164 388 L146 352 L118 292 L92 246 L68 202 L48 164 L78 134 L112 102 L124 64 Z"
              fill="var(--theme-surface-card)"
              fillOpacity={0.78}
              stroke="var(--theme-accent-primary)"
              strokeOpacity={0.45}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Route arcs connecting active node */}
            {cities
              .filter((c) => c.city !== active.city)
              .map((other) => (
                <line
                  key={other.city}
                  x1={active.mapX}
                  y1={active.mapY}
                  x2={other.mapX}
                  y2={other.mapY}
                  stroke="var(--theme-accent-coral)"
                  strokeOpacity={0.45}
                  strokeWidth="1.25"
                  strokeDasharray="4 4"
                />
              ))}
          </svg>

          {/* Accessible Hub Buttons */}
          {cities.map((c) => {
            const isSelected = c.city === active.city;
            return (
              <button
                key={c.city}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCity(c.city)}
                style={{
                  left: `${(c.mapX / 360) * 100}%`,
                  top: `${(c.mapY / 410) * 100}%`,
                }}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary ${
                  isSelected
                    ? "z-20 scale-110 bg-accent-primary text-[var(--theme-on-accent)] shadow-[0_8px_24px_rgba(201,82,43,0.45)]"
                    : "glass-pill z-10 text-ink-primary hover:border-accent-coral hover:text-accent-primary"
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-[var(--theme-on-accent)]" : "bg-accent-coral"
                    }`}
                  />
                  {c.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* City Selector Pills */}
        <div
          role="tablist"
          aria-label="Regional Atlas cities"
          className="mt-5 flex flex-wrap gap-2"
        >
          {cities.map((c) => {
            const isSelected = c.city === active.city;
            return (
              <button
                key={c.city}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedCity(c.city)}
                className={`rounded-full border px-3 py-1.5 font-mono text-xs transition-colors ${
                  isSelected
                    ? "border-accent-primary bg-accent-primary font-semibold text-[var(--theme-on-accent)]"
                    : "glass-pill text-ink-secondary hover:border-accent-primary/45 hover:text-ink-primary"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* City Culinary Monograph & Live Kitchens */}
      <div className="space-y-6 lg:col-span-7">
        <div className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-5">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-accent-primary">
                <MapPin className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
                {active.regionSubtitle}
              </p>
              <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-ink-primary sm:text-4xl">
                {active.label}
              </h2>
            </div>

            <Link
              href={`/discover?city=${active.city}`}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <span>Filter {active.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-ink-secondary sm:text-base">
            {active.culinaryHeritage}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {active.signatureFlavors.map((flavor) => (
              <span
                key={flavor}
                className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] text-accent-primary"
              >
                {flavor}
              </span>
            ))}
          </div>
        </div>

        {/* Grounded Kitchens in Selected City */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-coral">
              Seeded Kitchens in {active.label} ({active.kitchens.length})
            </p>
            <Link
              href={`/concierge`}
              className="inline-flex items-center gap-1 font-mono text-xs text-accent-primary hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Ask Concierge about {active.label}
            </Link>
          </div>

          {active.kitchens.length === 0 ? (
            <div className="glass-card rounded-2xl p-6 text-sm text-ink-secondary">
              No live kitchens available for {active.label} in the current
              database snapshot.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {active.kitchens.map((k) => (
                <Link
                  key={k.id}
                  href={`/restaurants/${k.slug}`}
                  data-cursor="restaurant"
                  className="glass-card group flex flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:border-accent-primary/60"
                >
                  {k.imagePath ? (
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-subtle">
                      <Image
                        src={k.imagePath}
                        alt={`${k.name} in ${k.locality}`}
                        fill
                        sizes="(max-width: 640px) 100vw, 35vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  ) : null}
                  <div className="flex flex-1 flex-col gap-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl font-medium text-ink-primary group-hover:text-accent-saffron">
                          {k.name}
                        </h3>
                        <p className="text-xs text-ink-secondary">{k.locality}</p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-xs text-accent-saffron">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        {k.rating.toFixed(1)}
                      </span>
                    </div>

                    {k.signatureDish ? (
                      <div className="rounded-xl border border-border-hairline bg-surface-subtle/60 px-3 py-2 text-xs">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-accent-coral">
                          Signature Dish
                        </p>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="font-medium text-ink-primary">
                            {k.signatureDish.name}
                          </span>
                          <span className="font-mono font-semibold text-accent-saffron">
                            {formatInr(k.signatureDish.pricePaise)}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-auto flex items-center justify-between pt-1 font-mono text-[11px] text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        ~{k.avgPrepMinutes} min
                      </span>
                      {k.supportsJain ? (
                        <span className="inline-flex items-center gap-1 text-diet-jain">
                          <Sprout className="h-3 w-3" aria-hidden="true" />
                          Jain friendly
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
