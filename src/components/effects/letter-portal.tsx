"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EditorialPlaceholder } from "@/components/catalog/editorial-placeholder";
import { formatInr } from "@/lib/domain/catalog";

export interface LetterPortalProps {
  restaurantName: string;
  monogram?: string;
  featuredDish?: {
    id: string;
    name: string;
    description: string;
    pricePaise: number;
    dietaryType: string;
    imagePath: string | null;
  } | null;
  restaurantImagePath: string | null;
  locality: string;
  cityLabel: string;
}

export function LetterPortal({
  restaurantName,
  monogram,
  featuredDish,
  restaurantImagePath,
  locality,
  cityLabel,
}: LetterPortalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const initial = (monogram || restaurantName.trim()[0] || "T").toUpperCase();

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const visualPath = featuredDish?.imagePath ?? restaurantImagePath;

  return (
    <div className="relative flex flex-col items-start gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen(true)}
          aria-expanded={isOpen}
          aria-controls="letter-portal-panel"
          className="group relative inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-accent-saffron/55 bg-surface-forest-soft font-display text-3xl italic text-accent-saffron shadow-md transition-all duration-300 hover:scale-105 hover:border-accent-coral hover:bg-accent-coral hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron motion-reduce:transition-none"
        >
          <span aria-hidden="true">{initial}</span>
          <span className="sr-only">
            Open signature dish portal for {restaurantName}
          </span>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-saffron">
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Signature Letter Portal</span>
          </p>
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="block text-left text-xs font-medium text-ink-inverse underline decoration-accent-coral/60 underline-offset-4 transition-colors hover:text-accent-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
          >
            {featuredDish
              ? `Inspect “${featuredDish.name}” through portal`
              : `Open editorial crest for ${restaurantName}`}
          </button>
        </div>
      </div>

      {/* Circular clip-path portal reveal */}
      <div
        id="letter-portal-panel"
        role="region"
        aria-label={`Signature spotlight for ${restaurantName}`}
        aria-hidden={!isOpen}
        style={{
          clipPath: isOpen
            ? "circle(150% at 32px 32px)"
            : "circle(0% at 32px 32px)",
        }}
        className={`motion-reduce:transition-none w-full overflow-hidden rounded-[1.5rem] border border-accent-saffron/45 bg-surface-forest-soft text-ink-inverse shadow-2xl transition-[clip-path,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen
            ? "pointer-events-auto max-h-[540px] opacity-100"
            : "pointer-events-none max-h-0 opacity-0"
        }`}
      >
        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-12 sm:items-center sm:p-6">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/15 bg-surface-aubergine sm:col-span-5">
            {visualPath ? (
              <Image
                src={visualPath}
                alt={featuredDish?.name ?? restaurantName}
                fill
                sizes="(max-width: 640px) 100vw, 260px"
                className="object-cover"
              />
            ) : (
              <EditorialPlaceholder
                name={featuredDish?.name ?? restaurantName}
                subtitle={locality}
                className="h-full w-full rounded-none border-0"
              />
            )}
          </div>

          <div className="min-w-0 space-y-3 sm:col-span-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-mauve">
                  Portal Reveal · {locality}, {cityLabel}
                </p>
                <h2 className="mt-1 font-display text-2xl font-medium text-ink-inverse">
                  {featuredDish ? featuredDish.name : restaurantName}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  triggerRef.current?.focus();
                }}
                aria-label="Close signature letter portal"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-surface-aubergine text-ink-inverse transition-colors hover:border-accent-coral hover:bg-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {featuredDish ? (
              <>
                <p className="text-sm leading-relaxed text-ink-inverse-muted">
                  {featuredDish.description}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="font-mono text-sm font-semibold text-accent-saffron">
                    {formatInr(featuredDish.pricePaise)}
                  </span>
                  <span className="rounded-full border border-accent-mauve/40 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-accent-mauve">
                    {featuredDish.dietaryType}
                  </span>
                  <Link
                    href={`#dish-${featuredDish.id}`}
                    onClick={() => setIsOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent-coral px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-terracotta"
                  >
                    <span>Jump to Dish</span>
                    <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </>
            ) : (
              <p className="text-sm leading-relaxed text-ink-inverse-muted">
                Verified restaurant profile with server-enforced dietary and
                allergen filtering across the complete menu below.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
