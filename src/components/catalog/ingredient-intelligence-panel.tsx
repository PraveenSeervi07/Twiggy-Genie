"use client";

import * as React from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Leaf,
  ShieldCheck,
} from "lucide-react";
import type { IngredientIntelligenceReport } from "@/server/services/ingredient-intelligence";

export function IngredientIntelligencePanel({
  report,
}: {
  report: IngredientIntelligenceReport;
}) {
  const [open, setOpen] = React.useState(false);

  const layerStatusLabel = report.ingredientsAvailable ? "Known" : "Unavailable";
  const allergenStatusLabel =
    report.allergenConfidence === "verified"
      ? "Verified"
      : report.allergenConfidence === "declared"
        ? "Declared"
        : "Unknown";

  return (
    <div className="pt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-surface-subtle/75 px-3 py-1 text-xs font-medium text-ink-primary transition-colors hover:border-accent-primary/40 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
      >
        <Info className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
        <span>Ingredient blueprint</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
          · {allergenStatusLabel}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Ingredient intelligence blueprint"
          className="blueprint-surface animate-blueprint-reveal relative mt-3 space-y-3 overflow-hidden rounded-xl border border-accent-primary/20 bg-surface-canvas p-4 text-xs"
        >
          {/* Restrained editorial blueprint corner marks */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2 top-2 h-2 w-2 border-l border-t border-accent-primary/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-2 h-2 w-2 border-r border-t border-accent-primary/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2 h-2 w-2 border-b border-l border-accent-primary/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 right-2 h-2 w-2 border-b border-r border-accent-primary/40"
          />

          {/* Layer 1: Key ingredients */}
          <div className="animate-blueprint-reveal relative z-10">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accent-primary">
                01 · Key ingredients
              </p>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                  report.ingredientsAvailable
                    ? "bg-diet-veg/10 text-diet-veg"
                    : "bg-surface-subtle text-ink-secondary"
                }`}
              >
                {layerStatusLabel}
              </span>
            </div>
            {report.ingredientsAvailable ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {report.keyIngredients.map((ing) => (
                  <span
                    key={ing}
                    className="rounded-full border border-border-hairline bg-surface-card px-2.5 py-0.5 font-medium text-ink-primary shadow-[0_1px_1px_rgba(28,25,23,0.03)]"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 rounded-lg border border-dashed border-border-hairline bg-surface-card/70 px-3 py-2 text-ink-secondary">
                Ingredient list not provided by kitchen. Missing details are never
                assumed allergen-free.
              </p>
            )}
          </div>

          {/* Layer 2: Dietary & Jain compatibility */}
          <div className="animate-blueprint-reveal-delay-1 relative z-10 grid gap-2 border-t border-border-hairline/80 pt-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border-hairline bg-surface-card p-2.5">
              <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent-primary">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>02 · Dietary fit</span>
              </p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {report.dietaryCompatibility.explanation}
              </p>
            </div>
            <div className="rounded-lg border border-border-hairline bg-surface-card p-2.5">
              <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-diet-jain">
                <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                <span>03 · Jain compliance</span>
              </p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {report.jainCompatibility.explanation}
              </p>
            </div>
          </div>

          {/* Layer 3: Allergen transparency */}
          <div className="animate-blueprint-reveal-delay-2 relative z-10 rounded-lg border border-border-hairline bg-surface-card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-primary">
                04 · Allergen transparency
              </p>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                  report.allergenConfidence === "verified"
                    ? "bg-diet-veg/10 text-diet-veg"
                    : report.allergenConfidence === "declared"
                      ? "bg-safety-warn-bg text-safety-warn"
                      : "bg-safety-block-bg text-safety-block"
                }`}
              >
                {allergenStatusLabel}
              </span>
            </div>
            <p className="mt-1.5 leading-relaxed text-ink-secondary">
              {report.allergenSummary}
            </p>
            {report.neverAssumeAllergenFreeNote ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-md bg-safety-warn-bg px-2.5 py-1.5 font-medium text-safety-warn">
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{report.neverAssumeAllergenFreeNote}</span>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
