"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Compass } from "lucide-react";

export interface CityAccordionItem {
  citySlug: string;
  cityLabel: string;
  restaurantName: string;
  locality: string;
  restaurantCount: number;
  sourceLabel: "Seeded Catalog" | "Static Preview (DB Offline)";
  imagePath: string | null;
}

export function CityAccordion({
  items,
}: {
  items: readonly CityAccordionItem[];
}) {
  const [activeSlug, setActiveSlug] = React.useState<string>(
    items[0]?.citySlug ?? "",
  );

  if (items.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Six Indian cities culinary accordion"
      data-cursor="gallery"
      className="flex flex-col gap-3 md:h-80 md:flex-row"
    >
      {items.map((item) => {
        const isActive = item.citySlug === activeSlug;
        return (
          <Link
            key={item.citySlug}
            href={`/discover?city=${item.citySlug}`}
            data-cursor="restaurant"
            onMouseEnter={() => setActiveSlug(item.citySlug)}
            onFocus={() => setActiveSlug(item.citySlug)}
            className={`group relative flex min-h-36 flex-col justify-end overflow-hidden rounded-2xl border p-4 transition-[flex-grow,box-shadow,border-color] duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron md:min-h-0 ${
              isActive
                ? "border-accent-saffron/70 md:flex-[2.8] md:shadow-[0_24px_50px_-18px_rgba(0,0,0,0.85)]"
                : "border-border-hairline md:flex-1"
            }`}
          >
            {item.imagePath ? (
              <Image
                src={item.imagePath}
                alt={`${item.restaurantName} in ${item.cityLabel}`}
                fill
                sizes="(max-width: 768px) 100vw, 30vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-[#17111A] via-[#2A1A2D] to-[#4A2218]"
              />
            )}

            <div
              aria-hidden="true"
              className={`absolute inset-0 transition-opacity duration-300 ${
                isActive
                  ? "bg-gradient-to-t from-[#09070B]/92 via-[#151018]/35 to-transparent"
                  : "bg-gradient-to-t from-[#09070B]/92 via-[#151018]/60 to-[#151018]/35"
              }`}
            />

            <div className="relative z-10 flex items-end justify-between gap-2 text-[#F7F1E8]">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F1C75B]">
                  <Compass className="h-3 w-3 shrink-0 text-[#EE754C]" aria-hidden="true" />
                  <span>{item.cityLabel}</span>
                </p>
                <p className="mt-1 truncate font-display text-lg font-medium leading-tight text-white">
                  {isActive ? item.restaurantName : item.cityLabel}
                </p>
                {isActive ? (
                  <p className="mt-0.5 truncate text-xs text-[#CFC4BA]">
                    {item.locality} · {item.restaurantCount} kitchens ·{" "}
                    <span className="text-[#F1C75B]">{item.sourceLabel}</span>
                  </p>
                ) : null}
              </div>
              {isActive ? (
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[#F1C75B]"
                  aria-hidden="true"
                />
              ) : null}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
