"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { EditorialPlaceholder } from "@/components/catalog/editorial-placeholder";

export interface GravityKitchenItem {
  slug: string;
  name: string;
  city: string;
  locality: string;
  rating: number;
  imagePath: string | null;
}

export interface GravityNodeState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function createInitialGravityPositions(
  count: number,
  containerWidth = 960,
): GravityNodeState[] {
  const cols = Math.max(1, Math.min(3, count));
  const cellW = containerWidth / cols;
  return Array.from({ length: count }, (_, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      x: Math.round(col * cellW + 16),
      y: Math.round(row * 176 + 16),
      vx: 0,
      vy: 0,
    };
  });
}

export function clampGravityPosition(
  node: GravityNodeState,
  bounds: { maxX: number; maxY: number },
): GravityNodeState {
  return {
    ...node,
    x: Math.min(Math.max(8, node.x), Math.max(8, bounds.maxX)),
    y: Math.min(Math.max(8, node.y), Math.max(8, bounds.maxY)),
  };
}

export function stepGravityPhysics(
  nodes: GravityNodeState[],
  bounds: { maxX: number; maxY: number },
  activeDragIndex: number | null,
): GravityNodeState[] {
  return nodes.map((node, idx) => {
    if (idx === activeDragIndex) return node;
    const gravity = 0.55;
    let vy = node.vy + gravity;
    let vx = node.vx * 0.96;
    let nextX = node.x + vx;
    let nextY = node.y + vy;

    if (nextY >= bounds.maxY) {
      nextY = bounds.maxY;
      vy = Math.abs(vy) < 1.2 ? 0 : -vy * 0.42;
      vx *= 0.88;
    }
    if (nextY < 8) {
      nextY = 8;
      vy = Math.abs(vy) * 0.3;
    }
    if (nextX <= 8 || nextX >= bounds.maxX) {
      nextX = Math.min(Math.max(8, nextX), Math.max(8, bounds.maxX));
      vx = -vx * 0.55;
    }

    return { x: nextX, y: nextY, vx, vy };
  });
}

export function GravityCollection({
  items,
}: {
  items: GravityKitchenItem[];
}) {
  const stageItems = items.slice(0, 4);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [gravityOn, setGravityOn] = useState(false);
  const [nodes, setNodes] = useState<GravityNodeState[]>(() =>
    createInitialGravityPositions(stageItems.length, 920),
  );
  const dragRef = useRef<{
    idx: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (!gravityOn) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let rafId = 0;
    const tick = () => {
      const width = stageRef.current?.clientWidth ?? 920;
      const maxX = Math.max(16, width - 256);
      const maxY = 230;
      setNodes((prev) =>
        stepGravityPhysics(prev, { maxX, maxY }, dragRef.current?.idx ?? null),
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gravityOn]);

  if (stageItems.length === 0) return null;

  const resetStage = () => {
    const width = stageRef.current?.clientWidth ?? 920;
    setGravityOn(false);
    setNodes(createInitialGravityPositions(stageItems.length, width));
  };

  const toggleGravity = () => {
    setGravityOn((prev) => {
      if (!prev) {
        const width = stageRef.current?.clientWidth ?? 920;
        const base = createInitialGravityPositions(stageItems.length, width);
        setNodes(
          base.map((n, i) => ({
            ...n,
            vx: (i % 2 === 0 ? 1 : -1) * (1.2 + i * 0.4),
            vy: -1.5,
          })),
        );
      }
      return !prev;
    });
  };

  const handleCardPointerDown = (
    idx: number,
    event: PointerEvent<HTMLDivElement>,
  ) => {
    if (!gravityOn) return;
    if ((event.target as HTMLElement).closest("a")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      idx,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleCardPointerMove = (
    idx: number,
    event: PointerEvent<HTMLDivElement>,
  ) => {
    if (!gravityOn || !dragRef.current || dragRef.current.idx !== idx) return;
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect) return;
    dragRef.current.moved = true;
    const maxX = Math.max(16, stageRect.width - 256);
    const next = clampGravityPosition(
      {
        x: event.clientX - stageRect.left - dragRef.current.offsetX,
        y: event.clientY - stageRect.top - dragRef.current.offsetY,
        vx: 0,
        vy: 0,
      },
      { maxX, maxY: 230 },
    );
    setNodes((prev) => prev.map((n, i) => (i === idx ? next : n)));
  };

  const handleCardPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <section
      aria-label="Playful gravity kitchen stage"
      className="rounded-[1.5rem] border border-border-hairline bg-surface-card p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-coral">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Gravity Collection · Interactive Shelf</span>
          </p>
          <h2 className="mt-1 font-display text-xl font-medium text-ink-primary">
            Curated Spotlight Kitchens
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleGravity}
            aria-pressed={gravityOn}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral ${
              gravityOn
                ? "bg-accent-coral text-ink-inverse"
                : "bg-surface-aubergine text-ink-inverse hover:bg-accent-coral"
            }`}
          >
            <span>{gravityOn ? "Gravity Active" : "Drop Gravity"}</span>
          </button>
          <button
            type="button"
            onClick={resetStage}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface-canvas px-3.5 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-accent-coral hover:text-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* When Gravity is Off or Reduced Motion: Clean responsive 4-col grid */}
      {!gravityOn ? (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stageItems.map((item) => (
            <Link
              key={item.slug}
              href={`/restaurants/${item.slug}`}
              className="group overflow-hidden rounded-2xl border border-border-hairline bg-surface-canvas transition-all hover:-translate-y-0.5 hover:border-accent-coral/50 hover:shadow-md"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-aubergine">
                {item.imagePath ? (
                  <Image
                    src={item.imagePath}
                    alt={item.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 280px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <EditorialPlaceholder
                    name={item.name}
                    subtitle={item.locality}
                    className="h-full w-full rounded-none border-0"
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-accent-coral">
                    {item.city} · ★ {item.rating.toFixed(1)}
                  </p>
                  <p className="mt-0.5 truncate font-display text-base font-medium text-ink-primary">
                    {item.name}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-accent-coral"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div
          ref={stageRef}
          className="relative mt-5 h-[360px] w-full overflow-hidden rounded-2xl border border-white/15 bg-surface-aubergine"
        >
          {stageItems.map((item, idx) => {
            const node = nodes[idx] ?? { x: idx * 210 + 16, y: 16, vx: 0, vy: 0 };
            return (
              <div
                key={item.slug}
                onPointerDown={(e) => handleCardPointerDown(idx, e)}
                onPointerMove={(e) => handleCardPointerMove(idx, e)}
                onPointerUp={handleCardPointerUp}
                onPointerCancel={handleCardPointerUp}
                style={{
                  transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
                }}
                className="absolute left-0 top-0 w-60 cursor-grab select-none overflow-hidden rounded-2xl border border-accent-saffron/45 bg-surface-forest-soft text-ink-inverse shadow-2xl active:cursor-grabbing"
              >
                <div className="relative h-24 w-full bg-surface-aubergine">
                  {item.imagePath ? (
                    <Image
                      src={item.imagePath}
                      alt={item.name}
                      fill
                      sizes="240px"
                      className="object-cover"
                    />
                  ) : (
                    <EditorialPlaceholder
                      name={item.name}
                      subtitle={item.locality}
                      className="h-full w-full rounded-none border-0"
                    />
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-accent-saffron">
                      {item.city}
                    </p>
                    <p className="truncate font-display text-sm font-medium text-ink-inverse">
                      {item.name}
                    </p>
                  </div>
                  <Link
                    href={`/restaurants/${item.slug}`}
                    aria-label={`Open ${item.name}`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-coral text-white hover:bg-accent-terracotta"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
