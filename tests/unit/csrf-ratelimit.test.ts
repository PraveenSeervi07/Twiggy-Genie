import { describe, expect, it, vi, afterEach } from "vitest";
import { assertSameOrigin } from "@/server/security/csrf";
import {
  RateLimiter,
  getClientIp,
} from "@/server/security/rate-limit";
import { AppError } from "@/server/errors";

describe("CSRF same-origin guard", () => {
  const originalOrigin = process.env.APP_ORIGIN;

  afterEach(() => {
    if (originalOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = originalOrigin;
    }
  });

  it("allows requests whose Origin matches APP_ORIGIN", () => {
    process.env.APP_ORIGIN = "http://localhost:3000";
    const req = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
      },
    });
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it("allows requests whose Origin matches the request Host header", () => {
    process.env.APP_ORIGIN = "http://localhost:3000";
    const req = new Request("https://twiggy.example.local/api/v1/auth/login", {
      method: "POST",
      headers: {
        origin: "https://twiggy.example.local",
        host: "twiggy.example.local",
      },
    });
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it("rejects mismatched Origin header with 403 CSRF_REJECTED", () => {
    process.env.APP_ORIGIN = "http://localhost:3000";
    const req = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        host: "localhost:3000",
      },
    });

    let caught: unknown;
    try {
      assertSameOrigin(req);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe("CSRF_REJECTED");
    expect((caught as AppError).status).toBe(403);
  });

  it("rejects missing Origin when Sec-Fetch-Site is cross-site", () => {
    const req = new Request("http://localhost:3000/api/v1/auth/logout", {
      method: "POST",
      headers: {
        "sec-fetch-site": "cross-site",
      },
    });

    expect(() => assertSameOrigin(req)).toThrow(AppError);
  });

  it("allows requests without Origin when Sec-Fetch-Site is same-origin or absent (CLI/tests)", () => {
    const sameOriginReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    });
    const cliReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
    });

    expect(() => assertSameOrigin(sameOriginReq)).not.toThrow();
    expect(() => assertSameOrigin(cliReq)).not.toThrow();
  });
});

describe("sliding-window RateLimiter", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests up to the limit and rejects the next with retryAfterSeconds >= 1", () => {
    const limiter = new RateLimiter(100);
    const key = "ip:127.0.0.1:login";

    expect(limiter.check(key, 3, 60_000).allowed).toBe(true);
    expect(limiter.check(key, 3, 60_000).allowed).toBe(true);
    const third = limiter.check(key, 3, 60_000);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const fourth = limiter.check(key, 3, 60_000);
    expect(fourth.allowed).toBe(false);
    expect(fourth.remaining).toBe(0);
    expect(fourth.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(fourth.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("resets allowance after the sliding window expires", () => {
    vi.useFakeTimers();
    const limiter = new RateLimiter(100);
    const key = "ip:10.0.0.1:register";

    expect(limiter.check(key, 2, 10_000).allowed).toBe(true);
    expect(limiter.check(key, 2, 10_000).allowed).toBe(true);
    expect(limiter.check(key, 2, 10_000).allowed).toBe(false);

    vi.advanceTimersByTime(10_001);

    const afterReset = limiter.check(key, 2, 10_000);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(1);
  });

  it("extracts client IP safely and falls back to unknown", () => {
    const withRealIp = new Request("http://localhost:3000", {
      headers: { "x-real-ip": "192.0.2.10" },
    });
    expect(getClientIp(withRealIp)).toBe("192.0.2.10");

    const withForwarded = new Request("http://localhost:3000", {
      headers: { "x-forwarded-for": "198.51.100.5, 10.0.0.1" },
    });
    expect(getClientIp(withForwarded)).toBe("198.51.100.5");

    const empty = new Request("http://localhost:3000");
    expect(getClientIp(empty)).toBe("unknown");
  });
});
