"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";

const SPICES = [
  "Saffron",
  "Cardamom",
  "Star Anise",
  "Kokum",
  "Curry Leaf",
  "Black Pepper",
] as const;

export function ParticleScatter() {
  const [scattered, setScattered] = React.useState(false);

  return (
    <div className="rounded-3xl border border-border-hairline bg-surface-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-coral">
            Particle Scatter
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Click to scatter or align culinary aroma tokens.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScattered((s) => !s)}
          aria-pressed={scattered}
          className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface-canvas px-3 py-1.5 text-xs font-medium text-ink-primary hover:border-accent-coral hover:text-accent-coral"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>{scattered ? "Align" : "Scatter"}</span>
        </button>
      </div>

      <div className="mt-5 flex min-h-20 flex-wrap items-center justify-center gap-2.5 overflow-hidden rounded-2xl border border-border-hairline bg-surface-canvas p-4">
        {SPICES.map((spice, idx) => {
          const offsetX = scattered ? (idx % 2 === 0 ? -1 : 1) * (10 + idx * 5) : 0;
          const offsetY = scattered ? (idx % 3 === 0 ? -12 : 10) : 0;
          const rotate = scattered ? (idx % 2 === 0 ? -10 : 12) : 0;
          return (
            <span
              key={spice}
              style={{
                transform: `translate(${offsetX}px, ${offsetY}px) rotate(${rotate}deg)`,
              }}
              className="rounded-full border border-accent-coral/35 bg-surface-aubergine px-3 py-1 font-mono text-[11px] text-accent-saffron transition-transform duration-500 ease-out motion-reduce:transition-none"
            >
              {spice}
            </span>
          );
        })}
      </div>
    </div>
  );
}
