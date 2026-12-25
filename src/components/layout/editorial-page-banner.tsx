import * as React from "react";
import { cn } from "@/lib/utils";

export function EditorialPageBanner({
  eyebrow,
  title,
  description,
  tone = "linen",
  maxWidth = "max-w-7xl",
  rightSlot,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  tone?: "linen" | "sage" | "forest";
  maxWidth?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-b border-border-hairline",
        tone === "linen" &&
          "editorial-grid-bg bg-surface-forest/75 text-ink-primary",
        tone === "sage" &&
          "blueprint-surface bg-surface-sage/80 text-ink-primary",
        tone === "forest" &&
          "blueprint-surface-dark bg-surface-aubergine/90 text-ink-primary",
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-5 px-4 py-10 sm:px-6 sm:py-12 lg:flex-row lg:items-end lg:justify-between lg:px-10",
          maxWidth,
        )}
      >
        <div className="max-w-2xl space-y-2.5">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent-primary">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-accent-coral"
            />
            {eyebrow}
          </p>
          <h1 className="animate-letter-portal font-display text-4xl font-medium leading-[1.06] tracking-[-0.03em] text-ink-primary sm:text-5xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">
              {description}
            </p>
          ) : null}
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
    </div>
  );
}
