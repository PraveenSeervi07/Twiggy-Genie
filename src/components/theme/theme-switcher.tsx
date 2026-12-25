"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import type { ThemePreference } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

const ITEMS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  Icon: typeof Moon;
}> = [
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "light", label: "Light", Icon: Sun },
  { value: "system", label: "System", Icon: Monitor },
] as const;

export function ThemeSwitcher({
  responsiveLabels = false,
  className,
}: {
  responsiveLabels?: boolean;
  className?: string;
}) {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={cn(
        "glass-pill inline-flex shrink-0 items-center gap-0.5 rounded-full p-1",
        className,
      )}
    >
      {ITEMS.map(({ value, label, Icon }) => {
        const active = mounted ? preference === value : value === "system";
        const title =
          value === "system" && mounted
            ? `System (${resolvedTheme === "dark" ? "Dark" : "Light"})`
            : `${label} theme`;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={title}
            title={title}
            onClick={() => setPreference(value)}
            className={cn(
              "inline-flex min-h-8 items-center justify-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary",
              active
                ? "bg-accent-primary text-[var(--theme-on-accent)] shadow-sm"
                : "text-ink-secondary hover:text-ink-primary",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className={responsiveLabels ? "hidden xl:inline" : "inline"}>
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
