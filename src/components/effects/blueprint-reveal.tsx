"use client";

import * as React from "react";
import Image from "next/image";
import { Layers, SlidersHorizontal } from "lucide-react";

export interface BlueprintRevealProps {
  imagePath: string;
  imageAlt: string;
  title: string;
  subtitle: string;
}

export function BlueprintReveal({
  imagePath,
  imageAlt,
  title,
  subtitle,
}: BlueprintRevealProps) {
  const [revealPct, setRevealPct] = React.useState(52);

  React.useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setRevealPct(100);
    }
  }, []);

  return (
    <section
      aria-label="Blueprint to photograph reveal"
      className="rounded-3xl border border-border-hairline bg-surface-card p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-coral">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Blueprint Reveal · Wireframe to Dish
          </p>
          <h2 className="mt-1 font-display text-xl font-medium text-ink-primary sm:text-2xl">
            {title}
          </h2>
        </div>
        <span className="font-mono text-xs text-ink-secondary">
          {revealPct}% real photo revealed
        </span>
      </div>

      <div
        className="relative aspect-[16/9] w-full select-none overflow-hidden rounded-2xl border border-border-hairline bg-surface-aubergine"
        onPointerMove={(e) => {
          if (e.buttons !== 1 && e.pointerType === "mouse") return;
          const rect = e.currentTarget.getBoundingClientRect();
          const next = Math.round(
            Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
          );
          setRevealPct(next);
        }}
      >
        {/* Base blueprint wireframe layer */}
        <div className="blueprint-surface-dark flex h-full w-full flex-col items-center justify-center p-6 text-center text-accent-saffron">
          <div className="h-24 w-40 rounded-xl border border-dashed border-accent-saffron/60 sm:h-32 sm:w-56" />
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.18em]">
            Blueprint Schematic · {subtitle}
          </p>
          <p className="mt-1 max-w-sm text-xs text-ink-inverse-muted">
            Ingredient layers, dietary hierarchy, and allergen boundaries mapped
            before plating.
          </p>
        </div>

        {/* Real photograph clipped by reveal slider */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - revealPct}% 0 0)` }}
        >
          <Image
            src={imagePath}
            alt={imageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 960px"
            className="object-cover"
          />
        </div>

        {/* Divider line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent-saffron shadow-[0_0_10px_#F1C75B]"
          style={{ left: `${revealPct}%` }}
        />
      </div>

      <label className="mt-4 flex items-center gap-3 text-xs text-ink-secondary">
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-accent-coral" aria-hidden="true" />
        <span className="sr-only">Adjust blueprint reveal percentage</span>
        <input
          type="range"
          min={0}
          max={100}
          value={revealPct}
          onChange={(e) => setRevealPct(Number(e.target.value))}
          className="h-2 w-full cursor-pointer accent-[#E56C43]"
        />
      </label>
    </section>
  );
}
