"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ALLERGENS,
  ALLERGEN_LABELS,
  CITIES,
  CITY_LABELS,
  DIETARY_TYPES,
  DIETARY_LABELS,
  type Allergen,
  type City,
  type DietaryType,
} from "@/lib/domain/catalog";
import type { UserPreferencesDto } from "@/server/services/preferences-service";

export function PreferencesForm({
  initialPreferences,
}: {
  initialPreferences: UserPreferencesDto;
}) {
  const [defaultCity, setDefaultCity] = React.useState<City | "">(
    initialPreferences.defaultCity ?? "",
  );
  const [dietaryPreference, setDietaryPreference] = React.useState<DietaryType>(
    initialPreferences.dietaryPreference,
  );
  const [allergenExclusions, setAllergenExclusions] = React.useState<Allergen[]>(
    initialPreferences.allergenExclusions,
  );
  const [defaultBudgetInr, setDefaultBudgetInr] = React.useState<string>(
    initialPreferences.defaultBudgetInr !== null
      ? String(initialPreferences.defaultBudgetInr)
      : "",
  );

  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const toggleAllergen = (allergen: Allergen) => {
    setAllergenExclusions((prev) =>
      prev.includes(allergen)
        ? prev.filter((item) => item !== allergen)
        : [...prev, allergen],
    );
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);

    try {
      const budgetTrimmed = defaultBudgetInr.trim();
      const res = await fetch("/api/v1/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultCity: defaultCity === "" ? null : defaultCity,
          dietaryPreference,
          allergenExclusions,
          defaultBudgetInr:
            budgetTrimmed === "" ? null : Math.round(Number(budgetTrimmed)),
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!res.ok) {
        setStatus({
          type: "error",
          message: body.error?.message ?? "Unable to save preferences.",
        });
        return;
      }

      setStatus({
        type: "success",
        message: "Preferences saved. Discovery and menus now enforce these rules automatically.",
      });
    } catch {
      setStatus({
        type: "error",
        message: "Network error while saving preferences.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {status ? (
        <div
          role={status.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            status.type === "success"
              ? "border-accent-primary/30 bg-accent-primary/10 text-accent-primary"
              : "border-safety-block/30 bg-safety-block-bg text-safety-block"
          }`}
        >
          {status.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{status.message}</span>
        </div>
      ) : null}

      <div className="space-y-2">
        <label
          htmlFor="pref-default-city"
          className="block text-sm font-medium text-ink-primary"
        >
          Default city
        </label>
        <select
          id="pref-default-city"
          value={defaultCity}
          onChange={(e) => setDefaultCity(e.target.value as City | "")}
          className="min-h-11 w-full rounded-xl border border-border-hairline bg-surface-card px-3.5 text-sm text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
        >
          <option value="">All cities</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {CITY_LABELS[c]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink-primary">
          Dietary classification
        </p>
        <div className="flex flex-wrap gap-2">
          {DIETARY_TYPES.map((dt) => (
            <Button
              key={dt}
              type="button"
              size="sm"
              variant={dietaryPreference === dt ? "primary" : "secondary"}
              aria-pressed={dietaryPreference === dt}
              onClick={() => setDietaryPreference(dt)}
            >
              {DIETARY_LABELS[dt]}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink-primary">
          Excluded allergens
        </p>
        <p className="text-xs text-ink-secondary">
          Dishes containing these allergens are blocked automatically; dishes with
          unknown allergen data are separated into Needs Verification.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {ALLERGENS.map((allergen) => {
            const active = allergenExclusions.includes(allergen);
            return (
              <button
                key={allergen}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAllergen(allergen)}
                className={`min-h-10 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary ${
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

      <div className="max-w-xs">
        <Input
          label="Default max INR per dish"
          type="number"
          min={100}
          max={10000}
          step={50}
          placeholder="e.g. 450"
          value={defaultBudgetInr}
          onChange={(e) => setDefaultBudgetInr(e.target.value)}
        />
      </div>

      <Button type="submit" variant="primary" size="lg" disabled={saving}>
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Saving…</span>
          </>
        ) : (
          "Save preferences"
        )}
      </Button>
    </form>
  );
}
