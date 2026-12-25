"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

const CELLS = Array.from({ length: 48 }, (_, i) => i);

/**
 * Interactive Dither Explosion — toggles a halftone/dither dot burst on click.
 */
export function DitherExplosion() {
  const [burst, setBurst] = React.useState(false);

  return (
    <div className="rounded-3xl border border-border-hairline bg-surface-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-coral">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Dither Explosion
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Halftone spice-burst micro-interaction.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setBurst((b) => !b)}
          aria-pressed={burst}
          className="rounded-full bg-surface-aubergine px-3.5 py-1.5 text-xs font-semibold text-ink-inverse transition-colors hover:bg-accent-coral"
        >
          {burst ? "Reassemble" : "Burst"}
        </button>
      </div>

      <div
        aria-hidden="true"
        className="mt-4 grid grid-cols-8 gap-1.5 rounded-2xl bg-surface-aubergine p-4"
      >
        {CELLS.map((idx) => {
          const row = Math.floor(idx / 8);
          const col = idx % 8;
          const dx = (col - 3.5) * (burst ? 9 : 0);
          const dy = (row - 2.5) * (burst ? 8 : 0);
          return (
            <span
              key={idx}
              style={{
                transform: `translate(${dx}px, ${dy}px) scale(${burst ? 0.55 : 1})`,
              }}
              className={`h-3 w-full rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none ${
                (row + col) % 3 === 0
                  ? "bg-accent-coral"
                  : (row + col) % 2 === 0
                    ? "bg-accent-saffron"
                    : "bg-accent-mauve/75"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
