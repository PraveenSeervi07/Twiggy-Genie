"use client";

import * as React from "react";

const ORB_POINTS = [
  { cx: 60, cy: 20, r: 3.5, color: "#F1C75B" },
  { cx: 92, cy: 36, r: 2.5, color: "#E56C43" },
  { cx: 100, cy: 64, r: 3, color: "#B9A1B8" },
  { cx: 82, cy: 94, r: 3.5, color: "#F1C75B" },
  { cx: 44, cy: 96, r: 2.5, color: "#E56C43" },
  { cx: 22, cy: 70, r: 3, color: "#B9A1B8" },
  { cx: 28, cy: 34, r: 2.5, color: "#F1C75B" },
  { cx: 60, cy: 58, r: 5.5, color: "#E56C43" },
] as const;

export function GenieParticleOrb({ active = false }: { active?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-[#3E263E] bg-surface-aubergine shadow-[0_14px_32px_-12px_rgba(33,19,33,0.45)]"
    >
      <svg
        viewBox="0 0 120 120"
        className={`h-20 w-20 ${active ? "animate-spin" : ""}`}
        style={{ animationDuration: "18s" }}
      >
        <circle
          cx="60"
          cy="60"
          r="40"
          fill="none"
          stroke="rgba(241, 199, 91, 0.22)"
          strokeDasharray="4 4"
        />
        <circle
          cx="60"
          cy="60"
          r="24"
          fill="none"
          stroke="rgba(229, 108, 67, 0.35)"
        />
        {ORB_POINTS.map((p, idx) => (
          <line
            key={`l-${idx}`}
            x1="60"
            y1="58"
            x2={p.cx}
            y2={p.cy}
            stroke="rgba(185, 161, 184, 0.25)"
            strokeWidth="1"
          />
        ))}
        {ORB_POINTS.map((p, idx) => (
          <circle key={`c-${idx}`} cx={p.cx} cy={p.cy} r={p.r} fill={p.color} />
        ))}
      </svg>
    </div>
  );
}
