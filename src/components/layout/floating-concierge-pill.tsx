"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

export function FloatingConciergePill() {
  const pathname = usePathname();

  if (pathname === "/concierge" || pathname.startsWith("/auth/")) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed right-4 bottom-5 z-30 sm:right-6 sm:bottom-6">
      <Link
        href="/concierge"
        aria-label="Open AI Food Concierge"
        className="glass-floating pointer-events-auto inline-flex min-h-11 items-center gap-2.5 rounded-full px-4 py-2.5 text-xs font-semibold text-ink-primary transition-transform duration-200 hover:-translate-y-0.5 hover:border-accent-primary/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
      >
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-primary text-[var(--theme-on-accent)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="tracking-tight">Ask Genie</span>
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-accent-coral motion-safe:animate-pulse"
        />
      </Link>
    </div>
  );
}
