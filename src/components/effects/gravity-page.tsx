"use client";

import * as React from "react";
import { RotateCcw, Sparkles } from "lucide-react";

/**
 * Opt-in Gravity Page toggle — playfully drops and tilts section cards
 * inside the current page with a one-click Reset. Respects
 * `prefers-reduced-motion: reduce` and keeps all content accessible.
 */
export function GravityPage() {
  const [active, setActive] = React.useState(false);

  React.useEffect(() => {
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>("[data-gravity-card]"),
    );
    if (targets.length === 0) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    targets.forEach((el, idx) => {
      if (active) {
        const tilt = (idx % 2 === 0 ? -1 : 1) * (1.8 + (idx % 3) * 0.9);
        const drop = 10 + (idx % 4) * 6;
        el.style.transition = "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = `translateY(${drop}px) rotate(${tilt}deg)`;
      } else {
        el.style.transition = "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "";
      }
    });

    return () => {
      targets.forEach((el) => {
        el.style.transform = "";
      });
    };
  }, [active]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-hairline bg-surface-card px-4 py-3 text-xs">
      <div className="flex items-center gap-2 text-ink-secondary">
        <Sparkles className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
        <span>
          <strong className="font-medium text-ink-primary">Gravity Page:</strong>{" "}
          {active ? "Section cards tilted under simulated gravity." : "Optional playful tilt across discovery sections."}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setActive((prev) => !prev)}
        aria-pressed={active}
        className="inline-flex items-center gap-1.5 rounded-full bg-surface-aubergine px-3.5 py-1.5 font-medium text-ink-inverse transition-colors hover:bg-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        <span>{active ? "Reset Page" : "Tilt Page"}</span>
      </button>
    </div>
  );
}
