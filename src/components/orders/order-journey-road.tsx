import { CheckCircle2, Circle, XCircle } from "lucide-react";

export const ORDER_ROAD_STEPS = [
  { key: "confirmed", label: "Confirmed" },
  { key: "preparing", label: "Preparing" },
  { key: "out_for_delivery", label: "On the way" },
  { key: "delivered", label: "Delivered" },
] as const;

export function computeOrderRoadProgress(status: string): {
  activeIndex: number;
  isCancelled: boolean;
  progressPercent: number;
} {
  if (status === "cancelled") {
    return { activeIndex: -1, isCancelled: true, progressPercent: 0 };
  }
  const idx = ORDER_ROAD_STEPS.findIndex((s) => s.key === status);
  if (idx === -1) {
    return { activeIndex: 0, isCancelled: false, progressPercent: 0 };
  }
  const progressPercent = Math.round(
    (idx / (ORDER_ROAD_STEPS.length - 1)) * 100,
  );
  return { activeIndex: idx, isCancelled: false, progressPercent };
}

export function OrderJourneyRoad({ status }: { status: string }) {
  const { activeIndex, isCancelled, progressPercent } =
    computeOrderRoadProgress(status);

  if (isCancelled) {
    return (
      <div
        role="status"
        aria-label="Order cancelled"
        className="flex items-center gap-3 rounded-2xl border border-safety-block/30 bg-safety-block-bg px-4 py-3 text-sm text-safety-block"
      >
        <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">Order journey halted — Cancelled</p>
          <p className="text-xs opacity-90">
            No further kitchen or delivery steps will proceed.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-label={`Order progress: ${ORDER_ROAD_STEPS[activeIndex]?.label ?? status}`}
      className="glass-card rounded-2xl p-5 sm:p-6"
    >
      {/* Inline SVG Page Road progress track */}
      <div className="relative px-2">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 8"
          preserveAspectRatio="none"
          className="h-2 w-full overflow-visible"
        >
          <line
            x1="0"
            y1="4"
            x2="100"
            y2="4"
            stroke="var(--theme-border-strong)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line
            x1="0"
            y1="4"
            x2={progressPercent}
            y2="4"
            stroke="var(--theme-accent-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>

        <ol className="mt-4 grid grid-cols-4 gap-2 text-center">
          {ORDER_ROAD_STEPS.map((step, idx) => {
            const done = idx <= activeIndex;
            const current = idx === activeIndex;
            return (
              <li
                key={step.key}
                className="flex flex-col items-center gap-1.5"
                aria-current={current ? "step" : undefined}
              >
                {done ? (
                  <CheckCircle2
                    className={`h-4 w-4 ${
                      current ? "text-accent-primary" : "text-diet-veg"
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-4 w-4 text-ink-secondary/40"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-mono text-[11px] sm:text-xs ${
                    done
                      ? "font-semibold text-ink-primary"
                      : "text-ink-secondary"
                  }`}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
