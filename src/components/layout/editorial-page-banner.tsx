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
  const isDark = tone === "forest";

  return (
    <div
      className={cn(
        "border-b",
        tone === "linen" &&
          "editorial-grid-bg border-border-hairline bg-surface-subtle/85 text-ink-primary",
        tone === "sage" &&
          "border-border-hairline bg-surface-sage/70 text-ink-primary",
        tone === "forest" &&
          "blueprint-surface-dark border-[#341E34] bg-surface-aubergine text-surface-canvas",
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-5 px-4 py-10 sm:px-6 sm:py-12 lg:flex-row lg:items-end lg:justify-between lg:px-10",
          maxWidth,
        )}
      >
        <div className="max-w-2xl space-y-2.5">
          <p
            className={cn(
              "inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em]",
              isDark ? "text-accent-saffron" : "text-accent-coral",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isDark ? "bg-accent-saffron" : "bg-accent-coral",
              )}
            />
            {eyebrow}
          </p>
          <h1
            className={cn(
              "animate-letter-portal font-display text-4xl font-medium leading-[1.06] tracking-[-0.03em] sm:text-5xl",
              isDark ? "text-surface-canvas" : "text-ink-primary",
            )}
          >
            {title}
          </h1>
          {description ? (
            <p
              className={cn(
                "max-w-xl text-sm leading-relaxed sm:text-base",
                isDark ? "text-ink-inverse-muted" : "text-ink-secondary",
              )}
            >
              {description}
            </p>
          ) : null}
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
    </div>
  );
}
