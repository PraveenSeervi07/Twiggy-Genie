"use client";

import * as React from "react";

/**
 * Jelly Scroll wrapper applies a subtle scroll-velocity skew to its content.
 * Automatically disabled when `prefers-reduced-motion: reduce` is active.
 */
export function JellyScroll({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let lastY = window.scrollY;
    let rafId = 0;

    const onScroll = () => {
      const nextY = window.scrollY;
      const delta = Math.max(-2.5, Math.min(2.5, (nextY - lastY) * 0.04));
      lastY = nextY;
      if (ref.current) {
        ref.current.style.transform = `skewY(${delta.toFixed(2)}deg)`;
      }
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (ref.current) {
          ref.current.style.transform = "skewY(0deg)";
        }
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="will-change-transform transition-transform duration-200 ease-out motion-reduce:transform-none"
    >
      {children}
    </div>
  );
}
