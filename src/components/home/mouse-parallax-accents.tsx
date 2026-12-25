"use client";

import * as React from "react";

interface ParallaxItem {
  id: string;
  label: string;
  depth: number;
  positionClass: string;
  toneClass: string;
  svg: React.ReactNode;
}

const ACCENT_ITEMS: readonly ParallaxItem[] = [
  {
    id: "star-anise",
    label: "Star Anise",
    depth: 18,
    positionClass: "left-6 top-10",
    toneClass: "border-accent-coral/35 bg-surface-card text-accent-coral",
    svg: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M16 3v26M3 16h26M6.8 6.8l18.4 18.4M25.2 6.8L6.8 25.2" strokeLinecap="round" />
        <circle cx="16" cy="16" r="3.5" fill="currentColor" fillOpacity="0.2" />
      </svg>
    ),
  },
  {
    id: "saffron",
    label: "Saffron",
    depth: 28,
    positionClass: "right-10 top-8",
    toneClass: "border-accent-saffron/55 bg-surface-aubergine text-accent-saffron",
    svg: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M16 27c0-9 5-16 10-20M16 27c0-10-4-17-9-21M16 27c0-8 0-15 0-23" strokeLinecap="round" />
        <circle cx="26" cy="7" r="1.5" fill="currentColor" />
        <circle cx="7" cy="6" r="1.5" fill="currentColor" />
        <circle cx="16" cy="4" r="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: "curry-leaf",
    label: "Curry Leaf",
    depth: 14,
    positionClass: "left-10 bottom-10",
    toneClass: "border-accent-mauve/55 bg-surface-card text-surface-aubergine",
    svg: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M6 26C10 15 17 9 27 6c-3 10-9 17-21 20Z" strokeLinejoin="round" />
        <path d="M6 26L20 12" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function MouseParallaxAccents() {
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const [active, setActive] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setActive(fine.matches && !reduced.matches);
    update();

    const onMove = (e: PointerEvent) => {
      if (!fine.matches || reduced.matches) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setOffset({ x: nx, y: ny });
    };

    const onLeave = () => setOffset({ x: 0, y: 0 });

    fine.addEventListener("change", update);
    reduced.addEventListener("change", update);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      fine.removeEventListener("change", update);
      reduced.removeEventListener("change", update);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 hidden overflow-hidden xl:block"
    >
      {ACCENT_ITEMS.map((item) => (
        <div
          key={item.id}
          style={{
            transform: `translate3d(${(offset.x * item.depth).toFixed(1)}px, ${(offset.y * item.depth).toFixed(1)}px, 0)`,
          }}
          className={`absolute flex items-center gap-2 rounded-full border px-3 py-1.5 shadow-sm transition-transform duration-200 ease-out ${item.positionClass} ${item.toneClass}`}
        >
          {item.svg}
          <span className="font-mono text-[10px] uppercase tracking-wider">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
