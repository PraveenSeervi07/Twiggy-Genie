"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  ShieldCheck,
  Sparkles,
  Sprout,
} from "lucide-react";

export interface ShowcaseSlide {
  city: string;
  citySlug: string;
  restaurantSlug?: string;
  dish: string;
  kitchen: string;
  dietaryLabel: string;
  priceInr: string;
  ratingLabel: string;
  transparencyScore: number | null;
  allergenNote: string;
  isLiveVerified: boolean;
  imagePath: string | null;
  accentGradient: string;
}

const DEFAULT_SHOWCASE_SLIDES: readonly ShowcaseSlide[] = [
  {
    city: "Bengaluru",
    citySlug: "bengaluru",
    restaurantSlug: "sattvic-bistro-indiranagar",
    dish: "Jain Ghee Roast Dosa",
    kitchen: "Sattvic Bistro · Indiranagar",
    dietaryLabel: "Catalog Preview (Live DB required)",
    priceInr: "—",
    ratingLabel: "Preview Mode",
    transparencyScore: null,
    allergenNote: "Connect live database to verify allergen & ingredient status",
    isLiveVerified: false,
    imagePath: "/images/restaurants/sattvic-bistro-indiranagar.jpg",
    accentGradient: "from-[#1A131E] via-[#261626] to-[#3D1D1E]",
  },
  {
    city: "Mumbai",
    citySlug: "mumbai",
    restaurantSlug: "bandra-coastal-table",
    dish: "Malvani Surmai Curry",
    kitchen: "Bandra Coastal Table · Bandra West",
    dietaryLabel: "Catalog Preview (Live DB required)",
    priceInr: "—",
    ratingLabel: "Preview Mode",
    transparencyScore: null,
    allergenNote: "Connect live database to verify allergen & ingredient status",
    isLiveVerified: false,
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
    accentGradient: "from-[#18121B] via-[#241625] to-[#4A1E19]",
  },
  {
    city: "Delhi",
    citySlug: "delhi",
    restaurantSlug: "hauz-khas-green-table",
    dish: "Jain Foxtail Millet Khichdi",
    kitchen: "Hauz Khas Green Table · Hauz Khas",
    dietaryLabel: "Catalog Preview (Live DB required)",
    priceInr: "—",
    ratingLabel: "Preview Mode",
    transparencyScore: null,
    allergenNote: "Connect live database to verify allergen & ingredient status",
    isLiveVerified: false,
    imagePath: "/images/restaurants/hauz-khas-green-table.jpg",
    accentGradient: "from-[#151018] via-[#221628] to-[#3A222E]",
  },
  {
    city: "Hyderabad",
    citySlug: "hyderabad",
    restaurantSlug: "deccan-dastarkhwan-jubilee",
    dish: "Hyderabadi Chicken Dum Biryani",
    kitchen: "Deccan Dastarkhwan · Jubilee Hills",
    dietaryLabel: "Catalog Preview (Live DB required)",
    priceInr: "—",
    ratingLabel: "Preview Mode",
    transparencyScore: null,
    allergenNote: "Connect live database to verify allergen & ingredient status",
    isLiveVerified: false,
    imagePath: "/images/restaurants/deccan-dastarkhwan-jubilee.jpg",
    accentGradient: "from-[#1A121A] via-[#2B1722] to-[#4D2615]",
  },
];

export function Culinary3DShowcase({
  slides,
}: {
  slides?: readonly ShowcaseSlide[];
}) {
  const items = slides && slides.length > 0 ? slides : DEFAULT_SHOWCASE_SLIDES;
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [tilt, setTilt] = React.useState({ rotateX: 0, rotateY: 0 });
  const stageRef = React.useRef<HTMLDivElement>(null);

  const active = items[activeIndex] ?? items[0]!;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Math.round(-py * 10 * 10) / 10,
      rotateY: Math.round(px * 12 * 10) / 10,
    });
  }

  function handlePointerLeave() {
    setTilt({ rotateX: 0, rotateY: 0 });
  }

  return (
    <div className="space-y-4">
      <div
        ref={stageRef}
        data-cursor="dish"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ perspective: "1200px" }}
        className="relative"
      >
        <div
          style={{
            transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
            transformStyle: "preserve-3d",
          }}
          className={`relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br ${active.accentGradient} p-6 text-ink-primary shadow-[0_32px_72px_-20px_rgba(0,0,0,0.85),0_0_40px_-14px_rgba(241,199,91,0.2)] transition-transform duration-200 ease-out sm:p-8`}
        >
          {active.imagePath ? (
            <Image
              src={active.imagePath}
              alt={`${active.kitchen} culinary table`}
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="pointer-events-none object-cover opacity-45"
            />
          ) : null}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09070B]/95 via-[#151018]/65 to-[#151018]/35"
          />

          <div
            style={{ transform: "translateZ(24px)" }}
            className="relative z-10 space-y-6"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-[#F1C75B] backdrop-blur-md">
                <Compass className="h-3.5 w-3.5 text-[#EE754C]" aria-hidden="true" />
                {active.city} · {active.isLiveVerified ? "Live Catalog" : "Offline Preview"}
              </span>
              <span className="rounded-full bg-[#F1C75B] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#140F16]">
                {active.ratingLabel}
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D8C7DC]">
                {active.kitchen}
              </p>
              <h2 className="font-display text-2xl font-medium tracking-tight text-white sm:text-3xl">
                {active.dish}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/15 bg-black/45 p-4 text-xs backdrop-blur-md">
              <div>
                <p className="text-[#CFC4BA]">Dietary &amp; Safety</p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-[#F1C75B]">
                  <Sprout className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {active.dietaryLabel}
                </p>
              </div>
              <div>
                <p className="text-[#CFC4BA]">Transparency Score</p>
                <p className="mt-1 flex items-center gap-1.5 font-mono font-medium text-white">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#EE754C]" aria-hidden="true" />
                  {active.transparencyScore !== null
                    ? `${active.transparencyScore}/100`
                    : "Unavailable"}
                </p>
              </div>
              <div className="col-span-2 flex items-center justify-between border-t border-white/10 pt-2.5">
                <span className="flex items-center gap-1.5 text-[#EFE7DE]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#F1C75B]" aria-hidden="true" />
                  {active.allergenNote}
                </span>
                <span className="font-mono text-sm font-semibold text-[#F1C75B]">
                  {active.priceInr}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#CFC4BA]">
                <Sparkles className="h-3.5 w-3.5 text-[#EE754C]" aria-hidden="true" />
                Confirmation gate active
              </span>
              <Link
                href={
                  active.restaurantSlug
                    ? `/restaurants/${active.restaurantSlug}`
                    : `/discover?city=${active.citySlug}`
                }
                className="inline-flex items-center gap-1 rounded-full bg-accent-terracotta px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#B2411C]"
              >
                Explore {active.city}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Featured culinary cities"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {items.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={slide.city}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveIndex(idx)}
              className={`rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                isActive
                  ? "glass-panel border-accent-primary/65 text-accent-primary"
                  : "glass-card text-ink-secondary hover:border-accent-primary/40 hover:text-ink-primary"
              }`}
            >
              <div className="font-medium">{slide.city}</div>
              <div className="truncate font-mono text-[10px] opacity-80">
                {slide.priceInr}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
