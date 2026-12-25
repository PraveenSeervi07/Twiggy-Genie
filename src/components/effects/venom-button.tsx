"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface VenomButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "coral" | "aubergine" | "saffron";
}

/**
 * Accessible liquid-hover button using CSS gooey expansion with full
 * keyboard focus ring, touch fallback, and prefers-reduced-motion support.
 */
export function VenomButton({
  className,
  variant = "coral",
  children,
  type = "button",
  ...props
}: VenomButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "group relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-2.5 text-sm font-semibold transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
        variant === "saffron"
          ? "bg-accent-primary text-[var(--theme-on-accent)] hover:text-white"
          : variant === "coral"
            ? "bg-accent-terracotta text-white"
            : "glass-pill text-ink-primary hover:text-white",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -inset-4 scale-0 rounded-full opacity-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-150 group-hover:opacity-100 motion-reduce:hidden",
          variant === "saffron"
            ? "bg-accent-terracotta"
            : variant === "coral"
              ? "bg-[#221A26]"
              : "bg-accent-terracotta",
        )}
      />
      <span className="relative z-10 inline-flex items-center gap-2">
        {children}
      </span>
    </button>
  );
}
