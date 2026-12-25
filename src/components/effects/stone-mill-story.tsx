"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Compass, Droplets, Flame, Sparkles } from "lucide-react";

interface CraftStage {
  id: string;
  step: string;
  verb: string;
  title: string;
  description: string;
  imagePath: string;
  imageAlt: string;
  meta: string;
  icon: React.ReactNode;
}

const CRAFT_STAGES: readonly CraftStage[] = [
  {
    id: "grind",
    step: "01",
    verb: "Grind",
    title: "Whole spices & verified grains",
    description:
      "Every dish in Twiggy Genie begins with declared ingredient provenance—flagging onion, garlic, nuts, and dairy before you ever add to cart.",
    imagePath: "/images/restaurants/malleswaram-tiffin-room.jpg",
    imageAlt: "Traditional South Indian filter coffee and fresh breakfast prep",
    meta: "Provenance First · Zero Hidden Allergens",
    icon: <Flame className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "pour",
    step: "02",
    verb: "Pour",
    title: "Slow extraction, honest metadata",
    description:
      "Our Food Transparency Score evaluates ingredient completeness separately from safety—unknown fields are always surfaced clearly.",
    imagePath: "/images/restaurants/dilli-rasoi-connaught-place.jpg",
    imageAlt: "Rich North Indian slow-simmered dal in brass vessel",
    meta: "Transparency Score · Honest Unknowns",
    icon: <Droplets className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "sip",
    step: "03",
    verb: "Sip",
    title: "Curated taste without compromise",
    description:
      "Compare 2–3 dishes side by side on price, prep time, and dietary compatibility so every meal matches your mood and palate.",
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
    imageAlt: "Coastal curry table spread in Bandra West, Mumbai",
    meta: "Side-by-Side Comparison · Budget Aware",
    icon: <Sparkles className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "discover",
    step: "04",
    verb: "Discover",
    title: "Six cities, one safe order gate",
    description:
      "From Bengaluru to Pune, assemble your meal via UI, AI Concierge, or MCP—always confirmed with single-use tokens.",
    imagePath: "/images/restaurants/deccan-dastarkhwan-jubilee.jpg",
    imageAlt: "Hyderabadi dum biryani in brass handi",
    meta: "6 Cities · Explicit Confirmation",
    icon: <Compass className="h-4 w-4" aria-hidden="true" />,
  },
];

export function StoneMillStory() {
  const sectionRef = React.useRef<HTMLElement>(null);
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const next = Math.max(0, Math.min(1, -rect.top / scrollable));
      setProgress(next);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const activeIdx = Math.min(
    CRAFT_STAGES.length - 1,
    Math.max(0, Math.floor(progress * CRAFT_STAGES.length)),
  );
  const activeStage = CRAFT_STAGES[activeIdx] ?? CRAFT_STAGES[0]!;

  return (
    <section
      ref={sectionRef}
      aria-label="Culinary craft scroll story: Grind, Pour, Sip, Discover"
      className="relative min-h-[150vh] border-b border-border-hairline bg-surface-subtle lg:min-h-[190vh]"
    >
      <div className="sticky top-[4.25rem] mx-auto flex w-full max-w-7xl flex-col justify-center px-4 py-8 sm:px-6 lg:top-[4.5rem] lg:min-h-[calc(100vh-4.5rem)] lg:px-10 lg:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent-coral">
              Craft Progression · Grind → Pour → Sip → Discover
            </p>
            <h2 className="font-display text-3xl font-medium tracking-[-0.025em] text-ink-primary sm:text-4xl">
              From raw ingredient to verified table
            </h2>
          </div>

          <span className="font-mono text-xs text-ink-secondary">
            {Math.round(progress * 100)}% scrolled
          </span>
        </div>

        {/* Continuous scroll progress track */}
        <div className="mb-8 h-1.5 w-full overflow-hidden rounded-full bg-border-hairline">
          <div
            className="h-full rounded-full bg-gradient-to-r from-surface-aubergine via-accent-coral to-accent-saffron transition-[width] duration-150 motion-reduce:transition-none"
            style={{ width: `${Math.max(6, Math.round(progress * 100))}%` }}
          />
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* 4-stage interactive beat list */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {CRAFT_STAGES.map((stage, idx) => {
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() =>
                    setProgress((idx + 0.15) / CRAFT_STAGES.length)
                  }
                  aria-pressed={isCurrent}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                    isCurrent
                      ? "border-accent-coral bg-surface-aubergine text-ink-inverse shadow-md"
                      : "border-border-hairline bg-surface-card text-ink-primary hover:border-accent-coral/50"
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      isCurrent
                        ? "bg-accent-coral text-white"
                        : "bg-surface-subtle text-accent-coral"
                    }`}
                  >
                    {stage.icon}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`font-mono text-[10px] uppercase tracking-[0.16em] ${
                        isCurrent ? "text-accent-saffron" : "text-accent-coral"
                      }`}
                    >
                      {stage.step} · {stage.verb}
                    </p>
                    <p className="mt-0.5 font-display text-lg font-medium leading-snug">
                      {stage.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right visual frame */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-border-hairline bg-surface-card shadow-lg">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-aubergine">
                {CRAFT_STAGES.map((stage, idx) => (
                  <Image
                    key={stage.id}
                    src={stage.imagePath}
                    alt={stage.imageAlt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 56vw"
                    className={`object-cover transition-all duration-500 ease-out motion-reduce:transition-none ${
                      idx === activeIdx
                        ? "scale-100 opacity-100"
                        : "pointer-events-none scale-105 opacity-0"
                    }`}
                  />
                ))}
                <span className="absolute left-4 top-4 rounded-full bg-surface-aubergine/90 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-saffron">
                  {activeStage.meta}
                </span>
              </div>
              <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-lg text-sm leading-relaxed text-ink-secondary">
                  {activeStage.description}
                </p>
                <Link
                  href="/discover"
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-accent-coral px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-terracotta"
                >
                  <span>Discover Now</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
