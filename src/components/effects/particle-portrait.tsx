"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

/**
 * Interactive Particle Portrait rendered on a lightweight HTML5 Canvas.
 * Uses geometric spice-lotus coordinates with gentle pointer scatter and
 * static fallback when `prefers-reduced-motion: reduce` is enabled.
 */
export function ParticlePortrait() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 320;
    const h = 220;
    canvas.width = w;
    canvas.height = h;

    const points: Array<{ bx: number; by: number; x: number; y: number; color: string }> = [];
    const palette = ["#E56C43", "#F1C75B", "#F8EBD7", "#B9A1B8"];
    for (let ring = 1; ring <= 4; ring += 1) {
      const count = ring * 14;
      const radius = ring * 20;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        const bx = w / 2 + Math.cos(angle) * radius * 1.15;
        const by = h / 2 + Math.sin(angle) * radius * 0.85;
        points.push({ bx, by, x: bx, y: by, color: palette[ring % palette.length]! });
      }
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: -999, y: -999 };
    let rafId = 0;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of points) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (!reduced && dist < 52 && dist > 0.1) {
          const force = (52 - dist) / 52;
          p.x += (dx / dist) * force * 6;
          p.y += (dy / dist) * force * 6;
        }
        p.x += (p.bx - p.x) * 0.1;
        p.y += (p.by - p.y) * 0.1;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduced) rafId = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * w;
      pointer.y = ((e.clientY - rect.top) / rect.height) * h;
    };
    const onLeave = () => {
      pointer.x = -999;
      pointer.y = -999;
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    draw();

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="rounded-3xl border border-white/15 bg-surface-aubergine p-5 text-ink-inverse shadow-lg">
      <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-saffron">
        <Sparkles className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
        Particle Portrait
      </p>
      <p className="mt-1 text-xs text-ink-inverse-muted">
        Move your pointer over the culinary constellation.
      </p>
      <canvas
        ref={canvasRef}
        aria-label="Interactive culinary particle constellation"
        className="mt-4 h-44 w-full rounded-2xl bg-[#150B15]"
      />
    </div>
  );
}
