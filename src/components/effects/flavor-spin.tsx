"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Compass, Flame, Leaf, Sparkles, Sprout } from "lucide-react";
import { FloralScramble } from "@/components/effects/floral-scramble";

export interface FlavorWheelNode {
  id: string;
  label: string;
  tagline: string;
  query: string;
  dietaryHint: string;
  accentColor: string;
  imagePath: string;
}

const FLAVOR_NODES: readonly FlavorWheelNode[] = [
  {
    id: "sattvic",
    label: "Temple Sattvic",
    tagline: "Zero onion/garlic Jain & pure vegetarian kitchens.",
    query: "jain",
    dietaryHint: "jain",
    accentColor: "#0F766E",
    imagePath: "/images/restaurants/sattvic-bistro-indiranagar.jpg",
  },
  {
    id: "coastal",
    label: "Coastal Spice",
    tagline: "Konkani curries, kokum coolers & crisp seafood.",
    query: "coastal",
    dietaryHint: "non_veg",
    accentColor: "#E56C43",
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
  },
  {
    id: "hearth",
    label: "Wood-Fired & Dal",
    tagline: "Slow-simmered lentils, sourdough & tandoor breads.",
    query: "dal",
    dietaryHint: "veg",
    accentColor: "#F1C75B",
    imagePath: "/images/restaurants/dilli-rasoi-connaught-place.jpg",
  },
  {
    id: "millet",
    label: "Millet & Bowls",
    tagline: "Nutrient-dense grain bowls & chilled sesame salads.",
    query: "bowl",
    dietaryHint: "veg",
    accentColor: "#B9A1B8",
    imagePath: "/images/restaurants/mylapore-annam-house.jpg",
  },
  {
    id: "biryani",
    label: "Royal Dum",
    tagline: "Saffron basmati biryanis & slow-cooked spices.",
    query: "biryani",
    dietaryHint: "non_veg",
    accentColor: "#E56C43",
    imagePath: "/images/restaurants/deccan-dastarkhwan-jubilee.jpg",
  },
];

export function FlavorSpin() {
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const active = FLAVOR_NODES[selectedIndex] ?? FLAVOR_NODES[0]!;
  const rotationDeg = -(selectedIndex * (360 / FLAVOR_NODES.length));

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12">
      {/* Interactive Radial Dial */}
      <div className="flex flex-col items-center gap-4 lg:col-span-5">
        <div
          data-cursor="drag"
          className="relative flex h-64 w-64 items-center justify-center rounded-full border border-[#3E263E] bg-surface-aubergine-deep shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] [--spin-r:96px] sm:h-72 sm:w-72 sm:[--spin-r:112px]"
        >
          {/* Rotating Saffron Orbit Ring with Miniature Thumbnails */}
          <div
            aria-hidden="true"
            style={{ transform: `rotate(${rotationDeg}deg)` }}
            className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-accent-saffron/45 transition-transform duration-500 ease-out motion-reduce:transition-none"
          >
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-accent-coral shadow-[0_0_12px_#E56C43]" />
            {FLAVOR_NODES.map((node, idx) => {
              const angle = (idx * 360) / FLAVOR_NODES.length - 90;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={node.id}
                  style={{
                    transform: `rotate(${angle}deg) translate(var(--spin-r)) rotate(${-angle - rotationDeg}deg)`,
                  }}
                  className={`absolute left-1/2 top-1/2 -ml-4 -mt-4 h-8 w-8 overflow-hidden rounded-full border transition-all duration-300 motion-reduce:transition-none ${
                    isSelected
                      ? "scale-110 border-accent-saffron ring-2 ring-accent-saffron/45"
                      : "border-white/25 opacity-75"
                  }`}
                >
                  <Image
                    src={node.imagePath}
                    alt=""
                    fill
                    sizes="32px"
                    className="object-cover"
                  />
                </div>
              );
            })}
          </div>

          {/* Center Core */}
          <div className="relative z-10 flex h-36 w-36 flex-col items-center justify-center rounded-full border border-white/15 bg-surface-aubergine px-4 text-center">
            <Sparkles className="h-4 w-4 text-accent-saffron" aria-hidden="true" />
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-mauve">
              Flavor Lens
            </p>
            <p className="mt-0.5 font-display text-lg font-medium leading-tight text-surface-canvas">
              {active.label}
            </p>
          </div>
        </div>

        {/* Accessible Keyboard Selector Buttons */}
        <div
          role="tablist"
          aria-label="Flavor Spin cuisine profiles"
          className="flex flex-wrap justify-center gap-2"
        >
          {FLAVOR_NODES.map((node, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={node.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedIndex(idx)}
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] transition-all ${
                  isSelected
                    ? "border-accent-saffron bg-accent-saffron font-semibold text-surface-aubergine"
                    : "border-white/20 bg-white/5 text-ink-inverse-muted hover:border-accent-coral hover:text-white"
                }`}
              >
                {node.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grounded Action Readout */}
      <div className="space-y-5 lg:col-span-7">
        <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-accent-saffron">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Flavor Spin · Culinary Discovery
        </p>
        <h3 className="font-display text-3xl font-medium tracking-[-0.02em] text-white sm:text-4xl">
          <FloralScramble text={active.label} />
        </h3>
        <p className="max-w-xl text-base leading-relaxed text-ink-inverse-muted">
          {active.tagline} Every filtered search still enforces your saved
          dietary hierarchy and allergen exclusions deterministically on the
          server.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono text-ink-inverse-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5">
            {active.dietaryHint === "jain" ? (
              <Sprout className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            ) : active.dietaryHint === "veg" ? (
              <Leaf className="h-3.5 w-3.5 text-lime-300" aria-hidden="true" />
            ) : (
              <Flame className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
            )}
            Lens query: &ldquo;{active.query}&rdquo;
          </span>
        </div>
        <div className="pt-2">
          <Link
            href={`/discover?q=${encodeURIComponent(active.query)}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-coral px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-terracotta"
          >
            Explore {active.label} kitchens
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
