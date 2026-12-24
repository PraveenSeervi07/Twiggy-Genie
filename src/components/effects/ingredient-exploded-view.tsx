"use client";

import * as React from "react";
import { Layers, Leaf, ShieldCheck, Sparkles } from "lucide-react";

export interface ExplodedDishInput {
  name: string;
  dietaryLabel: string;
  keyIngredients: readonly string[];
  allergenConfidence: string;
  allergenNote: string;
  prepMinutes: number | null;
  transparencyScore: number;
}

export function IngredientExplodedView({
  dish,
}: {
  dish: ExplodedDishInput;
}) {
  const [exploded, setExploded] = React.useState(true);
  const [burstTick, setBurstTick] = React.useState(0);

  const handleToggleExplode = () => {
    setExploded((prev) => !prev);
    setBurstTick((t) => t + 1);
  };

  const layers = [
    {
      index: "01",
      title: "Culinary Base & Prep",
      badge: dish.prepMinutes ? `~${dish.prepMinutes} min` : "Prep unverified",
      detail: `${dish.name} · ${dish.dietaryLabel}`,
      bg: "bg-surface-aubergine text-surface-canvas border-accent-mauve/30",
    },
    {
      index: "02",
      title: "Key Ingredients Layer",
      badge:
        dish.keyIngredients.length > 0
          ? `${dish.keyIngredients.length} listed`
          : "Unavailable",
      detail:
        dish.keyIngredients.length > 0
          ? dish.keyIngredients.join(" · ")
          : "Kitchen has not listed individual ingredients.",
      bg: "bg-surface-card text-ink-primary border-accent-coral/40",
    },
    {
      index: "03",
      title: "Allergen & Safety Boundary",
      badge: dish.allergenConfidence,
      detail: dish.allergenNote,
      bg: "bg-surface-subtle text-ink-primary border-border-strong",
    },
    {
      index: "04",
      title: "Food Transparency Index",
      badge: `${dish.transparencyScore}/100`,
      detail:
        "Metadata completeness score only — never a substitute for allergen verification.",
      bg: "bg-[#2C1A2C] text-accent-saffron border-accent-saffron/35",
    },
  ] as const;

  return (
    <div
      data-cursor="dish"
      className="rounded-3xl border border-border-hairline bg-surface-card p-6 shadow-[0_14px_34px_-18px_rgba(33,19,33,0.18)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-coral">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Exploded View · Interactive Dish Anatomy
          </p>
          <h3 className="font-display text-2xl font-medium text-ink-primary">
            {dish.name}
          </h3>
        </div>
        <button
          type="button"
          aria-pressed={exploded}
          onClick={handleToggleExplode}
          className="relative inline-flex min-h-10 items-center gap-1.5 overflow-visible rounded-full border border-border-strong bg-surface-canvas px-4 py-1.5 font-mono text-xs font-medium text-ink-primary transition-colors hover:border-accent-coral hover:bg-surface-subtle"
        >
          <Sparkles className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
          {exploded ? "Collapse 2D Stack" : "Explode Layers"}
          {burstTick > 0 ? (
            <span
              key={burstTick}
              aria-hidden="true"
              className="animate-blueprint-reveal pointer-events-none ml-1 inline-flex h-2 w-2 rounded-full bg-accent-coral ring-4 ring-accent-saffron/40"
            />
          ) : null}
        </button>
      </div>

      <div className="mt-5 grid gap-3">
        {layers.map((layer, idx) => (
          <div
            key={layer.index}
            style={{
              transform: exploded
                ? `translateY(${idx * 4}px) scale(${1 - idx * 0.01})`
                : "translateY(0px) scale(1)",
            }}
            className={`rounded-2xl border p-4 transition-transform duration-300 ease-out ${layer.bg}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] opacity-70">
                  {layer.index}
                </span>
                <span className="font-display text-base font-medium">
                  {layer.title}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-current/25 px-2.5 py-0.5 font-mono text-[10px] uppercase">
                {idx === 2 ? (
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                ) : idx === 0 ? (
                  <Leaf className="h-3 w-3" aria-hidden="true" />
                ) : null}
                {layer.badge}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed opacity-90">
              {layer.detail}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
