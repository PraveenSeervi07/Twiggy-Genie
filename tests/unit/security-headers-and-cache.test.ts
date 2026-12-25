import { describe, expect, it } from "vitest";
import { AppError, toErrorResponse } from "@/server/errors";
import { okResponse, rateLimitedResponse } from "@/server/http/json";

describe("HTTP security response headers and error sanitization", () => {
  it("sets Cache-Control: no-store on okResponse and rateLimitedResponse", () => {
    const okRes = okResponse({ ok: true }, "req-1", 200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");

    const rlRes = rateLimitedResponse("req-2", 0.2);
    expect(rlRes.status).toBe(429);
    expect(rlRes.headers.get("Retry-After")).toBe("1");
    expect(rlRes.headers.get("Cache-Control")).toBe("no-store");
  });

  it("maps Prisma database connectivity failures to honest 503 SERVICE_UNAVAILABLE without leaking internals", async () => {
    const fakeInitErr = new Error(
      "Invalid `prisma.user.create()`: Unable to open the database file /var/task/dev.db",
    );
    fakeInitErr.name = "PrismaClientInitializationError";

    const res = toErrorResponse(fakeInitErr, "req-db-down");
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const body = (await res.json()) as {
      error: { code: string; message: string };
    };
    expect(body.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(body.error.message).not.toContain("/var/task");
    expect(body.error.message).not.toContain("prisma");
  });

  it("redacts sensitive tokens in AppError responses and preserves no-store", async () => {
    const err = new AppError(
      "UNAUTHORIZED",
      401,
      "Rejected Bearer super-secret-jwt-token and tg_mcp_abc1234567890",
    );
    const res = toErrorResponse(err, "req-redact");
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const body = (await res.json()) as {
      error: { message: string };
    };
    expect(body.error.message).not.toContain("super-secret-jwt-token");
    expect(body.error.message).not.toContain("tg_mcp_abc1234567890");
    expect(body.error.message).toContain("[REDACTED]");
  });
});
