export type FreshnessState = "fresh" | "stale" | "unknown";

export interface DataFreshnessIndicator {
  state: FreshnessState;
  label: "Fresh" | "Stale" | "Unknown";
  updatedAt: string | null;
  ageHours: number | null;
  thresholdHours: number;
}

export const DEFAULT_FRESHNESS_MAX_AGE_HOURS = 168; // 7 days

export function getFreshnessThresholdHours(): number {
  const raw = process.env.DATA_FRESHNESS_MAX_AGE_HOURS;
  if (!raw) return DEFAULT_FRESHNESS_MAX_AGE_HOURS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_FRESHNESS_MAX_AGE_HOURS;
}

export function evaluateDataFreshness(
  updatedAt: Date | string | null | undefined,
  now: Date = new Date(),
  thresholdHours: number = getFreshnessThresholdHours(),
): DataFreshnessIndicator {
  if (!updatedAt) {
    return {
      state: "unknown",
      label: "Unknown",
      updatedAt: null,
      ageHours: null,
      thresholdHours,
    };
  }

  const parsed = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  if (Number.isNaN(parsed.getTime())) {
    return {
      state: "unknown",
      label: "Unknown",
      updatedAt: null,
      ageHours: null,
      thresholdHours,
    };
  }

  const diffMs = Math.max(0, now.getTime() - parsed.getTime());
  const ageHours = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;
  const isFresh = ageHours <= thresholdHours;

  return {
    state: isFresh ? "fresh" : "stale",
    label: isFresh ? "Fresh" : "Stale",
    updatedAt: parsed.toISOString(),
    ageHours,
    thresholdHours,
  };
}

export function aggregateMenuFreshness(
  timestamps: Array<Date | string | null | undefined>,
  now: Date = new Date(),
  thresholdHours: number = getFreshnessThresholdHours(),
): DataFreshnessIndicator {
  if (timestamps.length === 0) {
    return evaluateDataFreshness(null, now, thresholdHours);
  }

  const evaluated = timestamps.map((ts) =>
    evaluateDataFreshness(ts, now, thresholdHours),
  );
  if (evaluated.some((e) => e.state === "unknown")) {
    return {
      state: "unknown",
      label: "Unknown",
      updatedAt: null,
      ageHours: null,
      thresholdHours,
    };
  }

  // Pick the oldest timestamp so stale items are never masked as fresh.
  const oldest = evaluated.reduce((acc, cur) =>
    (cur.ageHours ?? 0) > (acc.ageHours ?? 0) ? cur : acc,
  );
  return oldest;
}
