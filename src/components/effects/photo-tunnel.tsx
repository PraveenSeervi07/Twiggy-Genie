"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";

const TUNNEL_FRAMES = [
  {
    slug: "sattvic-bistro-indiranagar",
    name: "Sattvic Bistro",
    city: "Bengaluru",
    imagePath: "/images/restaurants/sattvic-bistro-indiranagar.jpg",
  },
  {
    slug: "bandra-coastal-table",
    name: "Bandra Coastal Table",
    city: "Mumbai",
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
  },
  {
    slug: "dilli-rasoi-connaught-place",
    name: "Dilli Rasoi",
    city: "Delhi",
    imagePath: "/images/restaurants/dilli-rasoi-connaught-place.jpg",
  },
  {
    slug: "deccan-dastarkhwan-jubilee",
    name: "Deccan Dastarkhwan",
    city: "Hyderabad",
    imagePath: "/images/restaurants/deccan-dastarkhwan-jubilee.jpg",
  },
  {
    slug: "mylapore-annam-house",
    name: "Mylapore Annam House",
    city: "Chennai",
    imagePath: "/images/restaurants/mylapore-annam-house.jpg",
  },
] as const;

export function PhotoTunnel() {
  const [depthIdx, setDepthIdx] = React.useState(0);
  const count = TUNNEL_FRAMES.length;
  const current = TUNNEL_FRAMES[depthIdx] ?? TUNNEL_FRAMES[0]!;

  const move = (delta: number) =>
    setDepthIdx((prev) => ((prev + delta) % count + count) % count);

  return (
    <section
      aria-label="3D photo tunnel kitchen gallery"
      className="rounded-3xl border border-border-hairline bg-surface-aubergine p-6 text-ink-inverse shadow-xl sm:p-8"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-saffron">
            Photo Tunnel · Depth Perspective
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-white">
            Step through five photographed cities
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Step back in photo tunnel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-surface-forest-soft text-white hover:border-accent-saffron hover:text-accent-saffron"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Step forward in photo tunnel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-surface-forest-soft text-white hover:border-accent-saffron hover:text-accent-saffron"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative h-64 overflow-hidden rounded-2xl bg-[#150B15] [perspective:900px] sm:h-72">
        {TUNNEL_FRAMES.map((frame, idx) => {
          const offset = (idx - depthIdx + count) % count;
          const z = -offset * 120;
          const scale = Math.max(0.55, 1 - offset * 0.14);
          const opacity = offset > 3 ? 0 : Math.max(0.22, 1 - offset * 0.25);
          return (
            <div
              key={frame.slug}
              style={{
                transform: `translate(-50%, -50%) translateZ(${z}px) scale(${scale})`,
                opacity,
                zIndex: count - offset,
              }}
              className="absolute left-1/2 top-1/2 aspect-[16/10] w-[78%] max-w-md overflow-hidden rounded-2xl border border-accent-saffron/45 shadow-2xl transition-all duration-500 ease-out motion-reduce:transition-none"
            >
              <Image
                src={frame.imagePath}
                alt={`${frame.name} in ${frame.city}`}
                fill
                sizes="(max-width: 640px) 78vw, 448px"
                className="object-cover"
              />
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="font-display text-lg text-white">
          {current.name}{" "}
          <span className="font-mono text-xs uppercase tracking-wider text-accent-saffron">
            · {current.city}
          </span>
        </p>
        <Link
          href={`/restaurants/${current.slug}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent-coral px-4 py-2 text-xs font-semibold text-white hover:bg-accent-terracotta"
        >
          <span>Open Kitchen</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
