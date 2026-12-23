import {
  AlertTriangle,
  Circle,
  Diamond,
  Leaf,
  ShieldCheck,
  ShieldQuestion,
  Triangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DIETARY_LABELS,
  type AllergenConfidence,
  type DietaryType,
} from "@/lib/domain/catalog";

export function DietaryBadge({
  type,
  className,
}: {
  type: DietaryType | string;
  className?: string;
}) {
  if (type === "jain") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-diet-jain/30 bg-diet-jain/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-diet-jain",
          className,
        )}
      >
        <Leaf className="h-3 w-3" aria-hidden="true" />
        <span>{DIETARY_LABELS.jain}</span>
      </span>
    );
  }

  if (type === "veg") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-diet-veg/30 bg-diet-veg/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-diet-veg",
          className,
        )}
      >
        <Circle className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
        <span>{DIETARY_LABELS.veg}</span>
      </span>
    );
  }

  if (type === "eggetarian") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-diet-egg/35 bg-safety-warn-bg px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-safety-warn",
          className,
        )}
      >
        <Triangle className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
        <span>{DIETARY_LABELS.eggetarian}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-diet-nonveg/30 bg-diet-nonveg/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-diet-nonveg",
        className,
      )}
    >
      <Diamond className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
      <span>{DIETARY_LABELS.non_veg}</span>
    </span>
  );
}

export function AllergenConfidenceBadge({
  confidence,
  className,
}: {
  confidence: AllergenConfidence | string;
  className?: string;
}) {
  if (confidence === "verified") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-accent-primary/25 bg-accent-primary/8 px-2.5 py-0.5 text-[11px] font-medium text-accent-primary",
          className,
        )}
      >
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        <span>Allergens verified</span>
      </span>
    );
  }

  if (confidence === "declared") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-border-hairline bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary",
          className,
        )}
      >
        <ShieldQuestion className="h-3 w-3" aria-hidden="true" />
        <span>Declared</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-accent-warm/40 bg-safety-warn-bg px-2.5 py-0.5 text-[11px] font-semibold text-safety-warn",
        className,
      )}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      <span>CHECK ALLERGENS · UNKNOWN</span>
    </span>
  );
}
