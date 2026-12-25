"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, Layers, ShieldCheck, Sparkles } from "lucide-react";

interface StoryChapter {
  step: string;
  phaseLabel: string;
  title: string;
  leftNote: string;
  rightNote: string;
  imagePath: string;
  imageAlt: string;
  cityTag: string;
  ctaHref: string;
  ctaLabel: string;
}

const STORY_CHAPTERS: readonly StoryChapter[] = [
  {
    step: "01",
    phaseLabel: "Discover · Source",
    title: "Discover kitchens across six Indian cities",
    leftNote: "18 curated kitchens mapped across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune.",
    rightNote: "Filter by prep time, open status, and maximum dish price in integer INR.",
    imagePath: "/images/restaurants/sattvic-bistro-indiranagar.jpg",
    imageAlt: "Sattvic Bistro sunlit South Indian dining spread in Bengaluru",
    cityTag: "Bengaluru · Indiranagar",
    ctaHref: "/discover",
    ctaLabel: "Explore kitchens",
  },
  {
    step: "02",
    phaseLabel: "Verify · Inspect",
    title: "Understand every ingredient & allergen boundary",
    leftNote: "Dietary hierarchies (Jain, Veg, Eggetarian, Non-veg) enforced deterministically on the server.",
    rightNote: "Unknown allergen metadata is surfaced explicitly and never treated as safe.",
    imagePath: "/images/restaurants/mylapore-annam-house.jpg",
    imageAlt: "Mylapore Annam House heritage brass thali in Chennai",
    cityTag: "Chennai · Mylapore",
    ctaHref: "/preferences",
    ctaLabel: "Set safety profile",
  },
  {
    step: "03",
    phaseLabel: "Compare · Optimize",
    title: "Assemble the smartest meal within your budget",
    leftNote: "Side-by-side comparison scores grounded nutrition/prep/price metadata transparently.",
    rightNote: "Budget Optimizer builds single-restaurant combos with 5% GST and fees already calculated.",
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
    imageAlt: "Bandra Coastal Table seafood and coastal curry in Mumbai",
    cityTag: "Mumbai · Bandra West",
    ctaHref: "/optimizer",
    ctaLabel: "Open Budget Optimizer",
  },
  {
    step: "04",
    phaseLabel: "Plan · Confirm",
    title: "AI Concierge plans — you hold final confirmation",
    leftNote: "Multi-step DAG agent plans, tracks tool calls, and halts cleanly before placement.",
    rightNote: "Single-use confirmation tokens and >₹2,000 human step-up verification keep orders safe.",
    imagePath: "/images/restaurants/hauz-khas-green-table.jpg",
    imageAlt: "Hauz Khas Green Table millet bowls and botanical table in Delhi",
    cityTag: "Delhi · Hauz Khas",
    ctaHref: "/concierge",
    ctaLabel: "Meet AI Concierge",
  },
];

export function RailCrestStory() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = React.useState(0);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let ticking = false;
    const updateFromScroll = () => {
      ticking = false;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const scrolled = Math.max(0, Math.min(totalScrollable, -rect.top));
      const progress = scrolled / totalScrollable;
      const nextIdx = Math.min(
        STORY_CHAPTERS.length - 1,
        Math.max(0, Math.floor(progress * STORY_CHAPTERS.length)),
      );
      setActiveIdx(nextIdx);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateFromScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    updateFromScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const current = STORY_CHAPTERS[activeIdx] ?? STORY_CHAPTERS[0]!;

  return (
    <section
      ref={containerRef}
      aria-label="Culinary storytelling journey"
      className="blueprint-surface-dark relative min-h-[155vh] border-b border-[#382138] bg-surface-aubergine text-surface-canvas lg:min-h-[210vh]"
    >
      <div className="sticky top-[4.25rem] mx-auto flex w-full max-w-7xl flex-col justify-center px-4 py-8 sm:px-6 lg:top-[4.5rem] lg:min-h-[calc(100vh-4.5rem)] lg:px-10 lg:py-12">
        {/* Top Progression Bar (Stone Mill style beats) */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-accent-saffron">
            <Sparkles className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
            <span>Discover → Verify → Compare → Confirm</span>
          </p>

          <div
            role="tablist"
            aria-label="Story chapters"
            className="flex flex-wrap gap-1.5"
          >
            {STORY_CHAPTERS.map((ch, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={ch.step}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIdx(idx)}
                  className={`rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                    isActive
                      ? "border-accent-saffron bg-accent-saffron font-semibold text-surface-aubergine"
                      : "border-white/20 bg-white/5 text-ink-inverse-muted hover:border-accent-coral hover:text-white"
                  }`}
                >
                  {ch.step} · {ch.phaseLabel.split(" · ")[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rail Crest Mirrored 3-Column Sticky Stage */}
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Editorial Pillar */}
          <div className="min-w-0 space-y-4 lg:col-span-3">
            <span className="font-mono text-xs text-accent-coral">
              CHAPTER {current.step}
            </span>
            <h2 className="font-display text-2xl font-medium leading-tight text-white sm:text-3xl">
              {current.title}
            </h2>
            <div className="rounded-2xl border border-white/15 bg-surface-aubergine-deep/80 p-4 text-xs leading-relaxed text-ink-inverse-muted">
              <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-accent-saffron">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Food Intelligence
              </p>
              <p>{current.leftNote}</p>
            </div>
          </div>

          {/* Central Sticky Photography Visual */}
          <div className="min-w-0 lg:col-span-6">
            <div
              data-cursor="dish"
              className="relative aspect-[3/2] w-full overflow-hidden rounded-3xl border border-white/20 bg-surface-aubergine-deep shadow-[0_28px_64px_-22px_rgba(0,0,0,0.75)]"
            >
              {STORY_CHAPTERS.map((ch, idx) => (
                <Image
                  key={ch.step}
                  src={ch.imagePath}
                  alt={ch.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className={`object-cover transition-all duration-500 ease-out ${
                    idx === activeIdx
                      ? "scale-100 opacity-100"
                      : "pointer-events-none scale-105 opacity-0"
                  }`}
                />
              ))}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#150B15]/85 via-transparent to-[#150B15]/25"
              />
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#150B15]/85 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-accent-saffron">
                  <Compass className="h-3 w-3 text-accent-coral" aria-hidden="true" />
                  {current.cityTag}
                </span>
                <span className="rounded-full bg-accent-coral px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {current.phaseLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Right Mirrored Pillar */}
          <div className="min-w-0 space-y-4 lg:col-span-3">
            <div className="rounded-2xl border border-white/15 bg-surface-aubergine-deep/80 p-4 text-xs leading-relaxed text-ink-inverse-muted">
              <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-accent-coral">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Deterministic Guarantee
              </p>
              <p>{current.rightNote}</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-ink-inverse-muted">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-saffron" aria-hidden="true" />
              <span>Real catalog metadata · zero fabricated claims</span>
            </div>
            <Link
              href={current.ctaHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-coral px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-terracotta"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
