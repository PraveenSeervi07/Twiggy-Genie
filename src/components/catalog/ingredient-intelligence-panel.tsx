"use client";

import * as React from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Info, Leaf, ShieldCheck } from "lucide-react";
import type { IngredientIntelligenceReport } from "@/server/services/ingredient-intelligence";

export function IngredientIntelligencePanel({
  report,
}: {
  report: IngredientIntelligenceReport;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="pt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-surface-subtle/70 px-3 py-1 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
      >
        <Info className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
        <span>Ingredient intelligence</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div className="mt-3 space-y-3 rounded-xl border border-border-hairline bg-surface-canvas p-4 text-xs">
          {/* Key ingredients */}
          <div>
            <p className="font-semibold uppercase tracking-wider text-ink-secondary">
              Key ingredients
            </p>
            {report.ingredientsAvailable ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {report.keyIngredients.map((ing) => (
                  <span
                    key={ing}
                    className="rounded-full border border-border-hairline bg-surface-card px-2.5 py-0.5 text-ink-primary"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-ink-secondary">
                Ingredient list not provided by kitchen.
              </p>
            )}
          </div>

          {/* Dietary & Jain compatibility */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-border-hairline bg-surface-card p-2.5">
              <p className="flex items-center gap-1 font-semibold text-ink-primary">
                <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                <span>Dietary fit</span>
              </p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {report.dietaryCompatibility.explanation}
              </p>
            </div>
            <div className="rounded-lg border border-border-hairline bg-surface-card p-2.5">
              <p className="flex items-center gap-1 font-semibold text-ink-primary">
                <Leaf className="h-3.5 w-3.5 text-diet-jain" aria-hidden="true" />
                <span>Jain compliance</span>
              </p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {report.jainCompatibility.explanation}
              </p>
            </div>
          </div>

          {/* Allergen transparency */}
          <div className="rounded-lg border border-border-hairline bg-surface-card p-2.5">
            <p className="font-semibold text-ink-primary">
              Allergen transparency ({report.allergenConfidence})
            </p>
            <p className="mt-1 text-ink-secondary">{report.allergenSummary}</p>
            {report.neverAssumeAllergenFreeNote ? (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-md bg-safety-warn-bg px-2.5 py-1.5 font-medium text-safety-warn">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{report.neverAssumeAllergenFreeNote}</span>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
