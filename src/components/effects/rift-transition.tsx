"use client";

import Image from "next/image";
import { ShieldCheck, SplitSquareHorizontal } from "lucide-react";
import { useState } from "react";
import { EditorialPlaceholder } from "@/components/catalog/editorial-placeholder";

export interface RiftTransitionProps {
  restaurantName: string;
  cityLabel: string;
  locality: string;
  cuisineTags: string[];
  supportsJain: boolean;
  avgPrepMinutes: number;
  imagePath: string | null;
}

export function RiftTransition({
  restaurantName,
  cityLabel,
  locality,
  cuisineTags,
  supportsJain,
  avgPrepMinutes,
  imagePath,
}: RiftTransitionProps) {
  const [parted, setParted] = useState(false);

  return (
    <section
      aria-label="Kitchen provenance rift reveal"
      className="relative overflow-hidden rounded-[1.5rem] border border-border-hairline bg-surface-card p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-coral">
            Rift Provenance · {cityLabel}
          </p>
          <h2 className="font-display text-xl font-medium text-ink-primary sm:text-2xl">
            Kitchen Craft &amp; Verification Split
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setParted((prev) => !prev)}
          aria-expanded={parted}
          className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface-canvas px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:border-accent-coral hover:text-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral"
        >
          <SplitSquareHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{parted ? "Close Rift Split" : "Part Kitchen Rift"}</span>
        </button>
      </div>

      <div className="relative mt-5 grid grid-cols-1 gap-5 overflow-hidden rounded-2xl border border-border-hairline bg-surface-aubergine p-5 text-ink-inverse md:grid-cols-12 md:items-center">
        {/* Left photographic wing shifts subtly when parted */}
        <div
          className={`motion-reduce:transition-none relative aspect-[16/10] overflow-hidden rounded-xl border border-white/15 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:col-span-6 ${
            parted ? "md:-translate-x-2" : "md:translate-x-0"
          }`}
        >
          {imagePath ? (
            <Image
              src={imagePath}
              alt={`${restaurantName} kitchen provenance`}
              fill
              sizes="(max-width: 768px) 100vw, 480px"
              className="object-cover"
            />
          ) : (
            <EditorialPlaceholder
              name={restaurantName}
              subtitle={`${locality}, ${cityLabel}`}
              className="h-full w-full rounded-none border-0"
            />
          )}
        </div>

        {/* Right provenance wing shifts inversely */}
        <div
          className={`motion-reduce:transition-none min-w-0 space-y-3 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:col-span-6 ${
            parted ? "md:translate-x-2" : "md:translate-x-0"
          }`}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border border-accent-saffron/45 bg-accent-saffron/12 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-accent-saffron">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deterministic Catalog Verification</span>
          </div>

          <p className="text-sm leading-relaxed text-ink-inverse-muted">
            {restaurantName} in {locality} carries server-verified cuisine tags (
            {cuisineTags.join(", ") || "regional Indian"}) with strict allergen
            confidence preservation. Missing ingredient claims are never padded
            as safe.
          </p>

          <dl className="grid grid-cols-2 gap-3 pt-1 text-xs">
            <div className="rounded-xl border border-white/15 bg-surface-forest-soft p-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-mauve">
                Estimated Prep
              </dt>
              <dd className="mt-1 font-medium text-ink-inverse">
                ~{avgPrepMinutes} minutes
              </dd>
            </div>
            <div className="rounded-xl border border-white/15 bg-surface-forest-soft p-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-mauve">
                Jain Support
              </dt>
              <dd className="mt-1 font-medium text-ink-inverse">
                {supportsJain ? "Root-Free Dishes Flagged" : "Standard Prep"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
