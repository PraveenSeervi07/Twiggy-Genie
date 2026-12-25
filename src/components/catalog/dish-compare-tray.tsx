"use client";

import * as React from "react";
import Link from "next/link";
import { Scale, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function DishCompareTray({
  dishes,
}: {
  dishes: Array<{ id: string; name: string }>;
}) {
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  if (dishes.length < 2) return null;

  return (
    <div className="rounded-2xl border border-border-hairline bg-surface-subtle/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <Scale className="h-4 w-4 text-accent-primary" aria-hidden="true" />
          <span>Compare 2–3 dishes from this menu</span>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.length > 0 ? (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear ({selectedIds.length})
            </button>
          ) : null}
          {selectedIds.length >= 2 ? (
            <Link
              href={`/compare?ids=${encodeURIComponent(selectedIds.join(","))}`}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Compare {selectedIds.length} dishes
            </Link>
          ) : (
            <span className="font-mono text-xs text-ink-secondary">
              Select {2 - selectedIds.length} more
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {dishes.map((d) => {
          const active = selectedIds.includes(d.id);
          const disabled = !active && selectedIds.length >= 3;
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => toggle(d.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
                active
                  ? "border-accent-primary bg-accent-primary font-semibold text-[var(--theme-on-accent)]"
                  : "glass-pill text-ink-primary hover:bg-surface-subtle"
              }`}
            >
              {active ? "✓ " : "+ "}
              {d.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
