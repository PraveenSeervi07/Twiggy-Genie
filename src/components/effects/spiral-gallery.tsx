"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Expand,
  MapPin,
  Star,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { EditorialPlaceholder } from "@/components/catalog/editorial-placeholder";

export interface SpiralGalleryItem {
  slug: string;
  name: string;
  city: string;
  locality: string;
  rating: number;
  imagePath: string | null;
  cuisine?: string;
}

/** Wraps an arbitrary index cleanly into `[0, count - 1]`. */
export function wrapSpiralIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

/** Returns shortest signed circular offset in `[-floor(count/2), +floor(count/2)]`. */
export function getShortestSpiralOffset(
  index: number,
  activeIndex: number,
  count: number,
): number {
  if (count <= 1) return 0;
  let diff = wrapSpiralIndex(index - activeIndex, count);
  if (diff > count / 2) {
    diff -= count;
  }
  return diff;
}

export function SpiralGallery({ items }: { items: SpiralGalleryItem[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomedIndex, setZoomedIndex] = useState<number | null>(null);
  const [dragDeltaX, setDragDeltaX] = useState(0);
  const dragStartRef = useRef<number | null>(null);
  const lastWheelAtRef = useRef(0);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const count = items.length;
  const safeActive = wrapSpiralIndex(activeIndex, count);

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      setActiveIndex((prev) => wrapSpiralIndex(prev + delta, count));
    },
    [count],
  );

  useEffect(() => {
    if (zoomedIndex === null) return;
    closeButtonRef.current?.focus();

    const handleWindowKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setZoomedIndex(null);
        triggerRef.current?.focus();
      } else if (event.key === "ArrowLeft") {
        setZoomedIndex((prev) =>
          prev === null ? null : wrapSpiralIndex(prev - 1, count),
        );
      } else if (event.key === "ArrowRight") {
        setZoomedIndex((prev) =>
          prev === null ? null : wrapSpiralIndex(prev + 1, count),
        );
      }
    };

    window.addEventListener("keydown", handleWindowKey);
    return () => window.removeEventListener("keydown", handleWindowKey);
  }, [zoomedIndex, count]);

  const progressPct = useMemo(() => {
    if (count <= 0) return 0;
    return Math.round(((safeActive + 1) / count) * 100);
  }, [safeActive, count]);

  const activeItem = items[safeActive];
  if (!activeItem) return null;
  const zoomedItem =
    zoomedIndex !== null ? items[wrapSpiralIndex(zoomedIndex, count)] : null;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepBy(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepBy(1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(count - 1);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    dragStartRef.current = event.clientX;
    setDragDeltaX(0);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current === null) return;
    setDragDeltaX(event.clientX - dragStartRef.current);
  };

  const handlePointerUp = () => {
    if (dragStartRef.current === null) return;
    if (dragDeltaX <= -48) {
      stepBy(1);
    } else if (dragDeltaX >= 48) {
      stepBy(-1);
    }
    dragStartRef.current = null;
    setDragDeltaX(0);
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    const absX = Math.abs(event.deltaX);
    const absY = Math.abs(event.deltaY);
    if (absX < 18 || absX <= absY) return;
    const now = Date.now();
    if (now - lastWheelAtRef.current < 260) return;
    lastWheelAtRef.current = now;
    stepBy(event.deltaX > 0 ? 1 : -1);
  };

  return (
    <div
      className="relative space-y-5 rounded-[1.5rem] border border-white/15 bg-surface-aubergine p-5 text-ink-inverse shadow-[0_28px_70px_-30px_rgba(21,11,21,0.7)] sm:p-7"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="region"
      aria-roledescription="3D Spiral Kitchen Gallery"
      aria-label="Featured kitchens spiral showcase"
    >
      {/* Top Bar: Counter, Hint & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center rounded-full border border-accent-saffron/40 bg-accent-saffron/12 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-saffron">
            {String(safeActive + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </span>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-inverse-muted">
            Spiral Gallery · Drag, Wheel, or Arrow Keys
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => stepBy(-1)}
            aria-label="Previous kitchen in spiral"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-surface-forest-soft text-ink-inverse transition-colors hover:border-accent-saffron hover:text-accent-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => stepBy(1)}
            aria-label="Next kitchen in spiral"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-surface-forest-soft text-ink-inverse transition-colors hover:border-accent-saffron hover:text-accent-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setZoomedIndex(safeActive)}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent-coral/50 bg-accent-coral/20 px-3.5 py-1.5 text-xs font-medium text-ink-inverse transition-colors hover:bg-accent-coral hover:text-ink-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
          >
            <Expand className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zoom View</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D Spiral Arc Stage */}
      <div
        className="relative h-[300px] w-full select-none overflow-hidden [perspective:1200px] sm:h-[340px]"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-1/2 h-48 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(229,108,67,0.22)_0%,transparent_72%)] blur-2xl"
        />

        {items.map((item, idx) => {
          const offset = getShortestSpiralOffset(idx, safeActive, count);
          const absOffset = Math.abs(offset);
          const isCenter = offset === 0;
          const isVisible = absOffset <= 2;
          const translateX = offset * 215 + dragDeltaX * 0.35;
          const translateY = Math.pow(absOffset, 1.45) * 16;
          const translateZ = -absOffset * 115;
          const rotateY = -offset * 16;
          const rotateZ = offset * 2.5;
          const scale = isCenter ? 1 : Math.max(0.74, 1 - absOffset * 0.14);
          const opacity = !isVisible ? 0 : isCenter ? 1 : Math.max(0.45, 1 - absOffset * 0.28);

          return (
            <article
              key={item.slug}
              aria-hidden={!isVisible}
              style={{
                transform: `translate(-50%, -50%) translate3d(${translateX}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
                opacity,
                zIndex: 20 - absOffset,
              }}
              className={`motion-reduce:transition-none absolute left-1/2 top-1/2 w-[265px] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[320px] ${
                !isVisible ? "pointer-events-none" : ""
              }`}
            >
              <div
                onClick={() => {
                  if (isCenter) {
                    setZoomedIndex(idx);
                  } else {
                    setActiveIndex(idx);
                  }
                }}
                className={`group cursor-pointer overflow-hidden rounded-2xl border bg-surface-forest-soft shadow-lg transition-colors ${
                  isCenter
                    ? "border-accent-saffron/70 ring-1 ring-accent-saffron/30"
                    : "border-white/15 hover:border-accent-coral/60"
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-aubergine">
                  {item.imagePath ? (
                    <Image
                      src={item.imagePath}
                      alt={`${item.name} in ${item.locality}, ${item.city}`}
                      fill
                      sizes="(max-width: 640px) 265px, 320px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  ) : (
                    <EditorialPlaceholder
                      name={item.name}
                      subtitle={item.locality}
                      className="h-full w-full rounded-none border-0"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface-aubergine/90 to-transparent" />
                  <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-surface-aubergine/90 px-2.5 py-0.5 text-[11px] font-semibold text-accent-saffron backdrop-blur-xs">
                    <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                    {item.rating.toFixed(1)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-mauve">
                      {item.city} · {item.locality}
                    </p>
                    <h3 className="mt-1 truncate font-display text-lg font-medium text-ink-inverse">
                      {item.name}
                    </h3>
                  </div>
                  <Link
                    href={`/restaurants/${item.slug}`}
                    aria-label={`Inspect menu for ${item.name}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-surface-aubergine text-ink-inverse transition-colors hover:border-accent-coral hover:bg-accent-coral"
                  >
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom Bar: Active Kitchen Summary + Progress Track */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex min-w-0 items-center gap-2 text-ink-inverse-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-accent-coral" aria-hidden="true" />
            <span className="truncate font-medium text-ink-inverse">
              {activeItem.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{activeItem.locality}, {activeItem.city}</span>
          </div>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Select kitchen slide">
            {items.map((item, idx) => (
              <button
                key={item.slug}
                type="button"
                role="tab"
                aria-selected={idx === safeActive}
                aria-label={`Show ${item.name}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all motion-reduce:transition-none ${
                  idx === safeActive
                    ? "w-6 bg-accent-saffron"
                    : "w-2 bg-white/25 hover:bg-accent-mauve"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-forest-soft">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-coral to-accent-saffron transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Accessible Photo-Zoom Dialog */}
      {zoomedItem ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="spiral-zoom-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-aubergine/85 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setZoomedIndex(null);
              triggerRef.current?.focus();
            }
          }}
        >
          <div className="relative w-full max-w-2xl overflow-hidden rounded-[1.5rem] border border-white/20 bg-surface-forest-soft text-ink-inverse shadow-2xl">
            <div className="relative aspect-[16/10] w-full bg-surface-aubergine">
              {zoomedItem.imagePath ? (
                <Image
                  src={zoomedItem.imagePath}
                  alt={`${zoomedItem.name} dining atmosphere`}
                  fill
                  sizes="(max-width: 768px) 92vw, 672px"
                  className="object-cover"
                />
              ) : (
                <EditorialPlaceholder
                  name={zoomedItem.name}
                  subtitle={`${zoomedItem.locality}, ${zoomedItem.city}`}
                  className="h-full w-full rounded-none border-0"
                />
              )}
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close zoomed kitchen preview"
                onClick={() => {
                  setZoomedIndex(null);
                  triggerRef.current?.focus();
                }}
                className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-surface-aubergine/90 text-ink-inverse transition-colors hover:border-accent-coral hover:bg-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-saffron">
                  {zoomedItem.city} · {zoomedItem.locality} · ★ {zoomedItem.rating.toFixed(1)}
                </p>
                <h3
                  id="spiral-zoom-title"
                  className="mt-1 font-display text-2xl font-medium text-ink-inverse"
                >
                  {zoomedItem.name}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/restaurants/${zoomedItem.slug}`}
                  className="inline-flex items-center gap-2 rounded-full bg-accent-coral px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-terracotta"
                >
                  <span>Inspect Full Menu</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
