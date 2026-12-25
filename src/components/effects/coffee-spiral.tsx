"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Coffee } from "lucide-react";

interface SpiralDishNode {
  id: string;
  name: string;
  kitchen: string;
  city: string;
  note: string;
  imagePath: string;
  href: string;
}

const CULINARY_SPIRAL_ITEMS: readonly SpiralDishNode[] = [
  {
    id: "filter-kaapi",
    name: "Malleswaram Filter Kaapi",
    kitchen: "Malleswaram Tiffin Room",
    city: "Bengaluru",
    note: "Slow-dripped chicory-roast decoction paired with pure ghee tiffin classics.",
    imagePath: "/images/restaurants/malleswaram-tiffin-room.jpg",
    href: "/discover?city=bengaluru",
  },
  {
    id: "coastal-solkadhi",
    name: "Coastal Kokum & Curry",
    kitchen: "Bandra Coastal Table",
    city: "Mumbai",
    note: "Chilled kokum digestive balanced with bright Konkani coastal spice.",
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
    href: "/discover?city=mumbai",
  },
  {
    id: "dilli-dal",
    name: "Slow-Simmered Dal",
    kitchen: "Dilli Rasoi",
    city: "Delhi",
    note: "Overnight hearth-cooked lentils with declared dairy and spice metadata.",
    imagePath: "/images/restaurants/dilli-rasoi-connaught-place.jpg",
    href: "/discover?city=delhi",
  },
  {
    id: "deccan-dum",
    name: "Saffron Dum Biryani",
    kitchen: "Deccan Dastarkhwan",
    city: "Hyderabad",
    note: "Aromatic sealed-handi rice layered with saffron and roasted spices.",
    imagePath: "/images/restaurants/deccan-dastarkhwan-jubilee.jpg",
    href: "/discover?city=hyderabad",
  },
];

export function CoffeeSpiral() {
  const [active, setActive] = React.useState(0);
  const count = CULINARY_SPIRAL_ITEMS.length;
  const current = CULINARY_SPIRAL_ITEMS[active] ?? CULINARY_SPIRAL_ITEMS[0]!;

  const step = (delta: number) =>
    setActive((prev) => ((prev + delta) % count + count) % count);

  return (
    <section
      aria-label="Culinary pour spiral carousel"
      className="rounded-3xl border border-border-hairline bg-surface-aubergine p-6 text-ink-inverse shadow-xl sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-saffron">
            <Coffee className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
            Culinary Spiral · Craft Rotation
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-white sm:text-3xl">
            Signature Pour &amp; Spice Collection
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous craft item"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-surface-forest-soft text-white hover:border-accent-saffron hover:text-accent-saffron"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next craft item"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-surface-forest-soft text-white hover:border-accent-saffron hover:text-accent-saffron"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* Circular orbiting dish stage */}
        <div className="flex items-center justify-center overflow-visible lg:col-span-5">
          <div className="relative h-64 w-64 [--orbit-r:96px] sm:h-72 sm:w-72 sm:[--orbit-r:124px]">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-dashed border-accent-saffron/35"
            />
            <div className="absolute inset-10 overflow-hidden rounded-full border-2 border-accent-saffron/70 shadow-2xl">
              <Image
                src={current.imagePath}
                alt={current.name}
                fill
                sizes="220px"
                className="object-cover transition-transform duration-500 motion-reduce:transition-none"
              />
            </div>

            {CULINARY_SPIRAL_ITEMS.map((item, idx) => {
              const angle = (idx * 360) / count - active * (360 / count) - 90;
              const isSelected = idx === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(idx)}
                  aria-label={`Select ${item.name}`}
                  aria-pressed={isSelected}
                  style={{
                    transform: `rotate(${angle}deg) translate(var(--orbit-r)) rotate(${-angle}deg)`,
                  }}
                  className={`absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 overflow-hidden rounded-full border-2 transition-all duration-300 motion-reduce:transition-none ${
                    isSelected
                      ? "scale-110 border-accent-saffron ring-2 ring-accent-coral/60"
                      : "border-white/30 opacity-75 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={item.imagePath}
                    alt=""
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected item details */}
        <div className="space-y-4 lg:col-span-7">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-accent-mauve">
            {current.city} · {current.kitchen}
          </p>
          <h3 className="font-display text-3xl font-medium text-white">
            {current.name}
          </h3>
          <p className="max-w-lg text-sm leading-relaxed text-ink-inverse-muted">
            {current.note}
          </p>
          <Link
            href={current.href}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-coral px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-terracotta"
          >
            <span>Explore {current.city} kitchens</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
