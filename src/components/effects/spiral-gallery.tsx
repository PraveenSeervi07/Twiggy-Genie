"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { CITY_LABELS, type City } from "@/lib/domain/catalog";

export interface SpiralGalleryItem {
  slug: string;
  name: string;
  city: string;
  locality: string;
  rating: number;
  imagePath: string | null;
}

export function SpiralGallery({
  items,
}: {
  items: readonly SpiralGalleryItem[];
}) {
  const [activeIdx, setActiveIdx] = React.useState(0);

  if (items.length === 0) return null;

  return (
    <div data-cursor="gallery" className="space-y-4">
      <div className="flex gap-4 overflow-x-auto pb-4 pt-2 snap-x snap-mandatory">
        {items.map((item, idx) => {
          const offset = idx - activeIdx;
          const rotateDeg = Math.max(-4, Math.min(4, offset * 1.5));
          const translateY = Math.min(18, Math.abs(offset) * 6);

          return (
            <Link
              key={item.slug}
              href={`/restaurants/${item.slug}`}
              data-cursor="restaurant"
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              style={{
                transform: `translateY(${translateY}px) rotate(${rotateDeg}deg)`,
              }}
              className="group relative flex w-64 shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-border-hairline bg-surface-card shadow-[0_12px_30px_-16px_rgba(33,19,33,0.22)] transition-transform duration-300 ease-out hover:border-accent-coral sm:w-72"
            >
              <div className="relative aspect-[3/2] w-full overflow-hidden bg-surface-subtle">
                {item.imagePath ? (
                  <Image
                    src={item.imagePath}
                    alt={`${item.name} in ${item.locality}`}
                    fill
                    sizes="288px"
                    className="animate-liquid-reveal object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-surface-aubergine font-display text-2xl text-accent-saffron">
                    {item.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-surface-aubergine/90 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-accent-saffron">
                  {CITY_LABELS[item.city as City] ?? item.city}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-display text-lg font-medium text-ink-primary group-hover:text-accent-coral">
                      {item.name}
                    </h3>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-ink-primary">
                      <Star
                        className="h-3 w-3 fill-accent-saffron text-accent-saffron"
                        aria-hidden="true"
                      />
                      {item.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">{item.locality}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-accent-coral">
                  Inspect kitchen <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
