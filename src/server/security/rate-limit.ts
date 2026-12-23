export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * In-process sliding-window rate limiter.
 *
 * Scoped explicitly as per-process for local/single-node v1 execution.
 * Enforces a bounded key map with periodic stale-entry pruning so memory stays capped.
 */
export class RateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxKeys: number;
  private checkCount = 0;

  constructor(maxKeys = 5_000) {
    this.maxKeys = maxKeys;
  }

  public check(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = Date.now();
    const windowStart = now - windowMs;

    this.checkCount += 1;
    if (this.checkCount % 200 === 0 || this.buckets.size > this.maxKeys) {
      this.prune(windowStart);
    }

    const timestamps = this.buckets.get(key) ?? [];
    const active = timestamps.filter((ts) => ts > windowStart);

    if (active.length >= limit) {
      const oldest = active[0] ?? now;
      const retryAfterMs = Math.max(1_000, oldest + windowMs - now);
      this.buckets.set(key, active);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
      };
    }

    active.push(now);
    if (!this.buckets.has(key) && this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }
    this.buckets.set(key, active);

    return {
      allowed: true,
      remaining: Math.max(0, limit - active.length),
      retryAfterSeconds: 0,
    };
  }

  public reset(): void {
    this.buckets.clear();
    this.checkCount = 0;
  }

  private prune(windowStart: number): void {
    for (const [key, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, active);
      }
    }
  }
}

const defaultLimiter = new RateLimiter();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  return defaultLimiter.check(key, limit, windowMs);
}

export function resetRateLimiterForTests(): void {
  defaultLimiter.reset();
}

export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded && forwarded.length <= 64) {
    return forwarded;
  }

  return "unknown";
}
