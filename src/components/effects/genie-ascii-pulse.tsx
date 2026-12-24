"use client";

import * as React from "react";

const ASCII_FRAMES = [
  [
    "  ╭── ✦ ──╮  ",
    " ╱  (◐‿◑)  ╲ ",
    " ╲  ░░░░░  ╱ ",
    "  ╰── ◈ ──╯  ",
  ].join("\n"),
  [
    "  ╭── ✧ ──╮  ",
    " ╱  (◑‿◐)  ╲ ",
    " ╲  ▒▒▒▒▒  ╱ ",
    "  ╰── ◇ ──╯  ",
  ].join("\n"),
  [
    "  ╭── ✶ ──╮  ",
    " ╱  (◉‿◉)  ╲ ",
    " ╲  ▓▓▓▓▓  ╱ ",
    "  ╰── ◆ ──╯  ",
  ].join("\n"),
] as const;

export function GenieAsciiPulse({ active }: { active: boolean }) {
  const [frame, setFrame] = React.useState(0);

  React.useEffect(() => {
    if (!active) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setFrame((prev) => (prev + 1) % ASCII_FRAMES.length);
    }, 360);
    return () => window.clearInterval(id);
  }, [active]);

  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-3 rounded-2xl border border-[#3E263E] bg-surface-aubergine px-3.5 py-2.5 text-accent-saffron"
    >
      <pre className="font-mono text-[10px] leading-[1.15] text-accent-coral">
        {ASCII_FRAMES[frame]}
      </pre>
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-saffron">
          {active ? "Genie Planning..." : "Genie Studio Ready"}
        </p>
        <p className="truncate font-mono text-[10px] text-ink-inverse-muted">
          {active
            ? "Evaluating dietary & allergen DAG"
            : "Deterministic safety rules armed"}
        </p>
      </div>
    </div>
  );
}
