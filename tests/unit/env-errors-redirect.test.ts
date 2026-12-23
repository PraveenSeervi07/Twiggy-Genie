import { describe, expect, it, vi } from "vitest";
import { getAiMode, getServerEnv } from "@/server/env";
import {
  AppError,
  createRequestId,
  redactSensitiveString,
  toErrorResponse,
} from "@/server/errors";
import { sanitizeReturnTo } from "@/lib/security/redirect";

describe("getServerEnv & getAiMode", () => {
  it("resolves sensible defaults when optional env vars are absent", () => {
    const env = getServerEnv({ NODE_ENV: "test" });

    expect(env.DATABASE_URL).toBe("file:./dev.db");
    expect(env.APP_ORIGIN).toBe("http://localhost:3000");
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.GEMINI_MODEL).toBe("gemini-2.5-flash");
    expect(env.ENABLE_DEMO_CONTROLS).toBe(true);
    expect(env.DEMO_USER_PASSWORD).toBeUndefined();
  });

  it("treats blank GEMINI_API_KEY as local_fallback and non-empty as gemini", () => {
    expect(getAiMode({ NODE_ENV: "test" })).toBe("local_fallback");
    expect(getAiMode({ NODE_ENV: "test", GEMINI_API_KEY: "   " })).toBe(
      "local_fallback",
    );
    expect(getAiMode({ NODE_ENV: "test", GEMINI_API_KEY: "fake-key" })).toBe(
      "gemini",
    );
  });

  it("rejects malformed APP_ORIGIN without echoing secret env values", () => {
    const secret = "AIzaSuperSecretValue12345";
    let caught: unknown;
    try {
      getServerEnv({
        NODE_ENV: "test",
        APP_ORIGIN: "not-a-url",
        GEMINI_API_KEY: secret,
        DEMO_USER_PASSWORD: "my-super-secret-passphrase",
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).toContain("APP_ORIGIN");
    expect(message).not.toContain("not-a-url");
    expect(message).not.toContain(secret);
    expect(message).not.toContain("my-super-secret-passphrase");
  });

  it("rejects APP_ORIGIN with embedded path or credentials", () => {
    expect(() =>
      getServerEnv({
        NODE_ENV: "test",
        APP_ORIGIN: "http://localhost:3000/subpath",
      }),
    ).toThrow(/APP_ORIGIN/);

    expect(() =>
      getServerEnv({
        NODE_ENV: "test",
        APP_ORIGIN: "https://user:pass@example.com",
      }),
    ).toThrow(/APP_ORIGIN/);
  });

  it("parses ENABLE_DEMO_CONTROLS as boolean", () => {
    expect(
      getServerEnv({ NODE_ENV: "test", ENABLE_DEMO_CONTROLS: "false" })
        .ENABLE_DEMO_CONTROLS,
    ).toBe(false);
    expect(
      getServerEnv({ NODE_ENV: "test", ENABLE_DEMO_CONTROLS: "true" })
        .ENABLE_DEMO_CONTROLS,
    ).toBe(true);
  });
});

describe("errors & redaction", () => {
  it("generates UUID request ids", () => {
    const id = createRequestId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("redacts Bearer tokens, MCP tokens, session cookies, Gemini keys, and confirmation tokens", () => {
    const raw =
      "Authorization: Bearer eyJhbGciOi.abc123; cookie tg_session=secret_sess_99; mcp=tg_mcp_abcd1234EFGH; key=AIzaSyDummyKey123456; cnf=cnf_tok_xyz; hv=hv_tok_999";
    const redacted = redactSensitiveString(raw);

    expect(redacted).not.toContain("eyJhbGciOi.abc123");
    expect(redacted).not.toContain("secret_sess_99");
    expect(redacted).not.toContain("tg_mcp_abcd1234EFGH");
    expect(redacted).not.toContain("AIzaSyDummyKey123456");
    expect(redacted).not.toContain("cnf_tok_xyz");
    expect(redacted).not.toContain("hv_tok_999");

    expect(redacted).toContain("Bearer [REDACTED]");
    expect(redacted).toContain("tg_session=[REDACTED]");
    expect(redacted).toContain("tg_mcp_[REDACTED]");
    expect(redacted).toContain("AIza[REDACTED]");
    expect(redacted).toContain("cnf_[REDACTED]");
    expect(redacted).toContain("hv_[REDACTED]");
  });

  it("maps AppError to exact status and structured envelope", async () => {
    const error = new AppError("VALIDATION_ERROR", 400, "Invalid input", {
      field: "email",
    });
    const res = toErrorResponse(error, "req-123");

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: { field: "email" },
      },
      meta: { requestId: "req-123" },
    });
  });

  it("maps unknown errors to generic 500 without leaking message or stack", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = toErrorResponse(
        new Error("secret db password stack trace"),
        "req-500",
      );
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body).toEqual({
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred.",
        },
        meta: { requestId: "req-500" },
      });
      expect(JSON.stringify(body)).not.toContain("secret db password");
      expect(spy).toHaveBeenCalledWith("[api_error]", {
        requestId: "req-500",
        errorName: "Error",
      });
    } finally {
      spy.mockRestore();
    }
  });
});

describe("sanitizeReturnTo", () => {
  it("allows valid single-slash internal paths", () => {
    expect(sanitizeReturnTo("/discover", "/preferences")).toBe("/discover");
    expect(
      sanitizeReturnTo("/restaurants/foo?tab=menu#mains", "/discover"),
    ).toBe("/restaurants/foo?tab=menu#mains");
    expect(sanitizeReturnTo("/preferences", "/discover")).toBe("/preferences");
    expect(sanitizeReturnTo("  /orders/ord_123  ", "/discover")).toBe(
      "/orders/ord_123",
    );
  });

  it.each([
    "",
    "   ",
    null,
    undefined,
    "https://evil.com",
    "http://localhost:3000/discover",
    "//evil.com",
    "/\\evil.com",
    "/discover\\evil",
    "javascript:alert(1)",
    "/javascript:alert(1)",
    "/auth/sign-in",
    "/auth/sign-up?next=/discover",
    "/auth",
    "/api/health",
    "/api/v1/auth/me",
    "/discover\r\nSet-Cookie: evil=1",
    "/discover\x00",
    `/${"a".repeat(2050)}`,
  ])("rejects unsafe returnTo value %j and falls back", (input) => {
    expect(sanitizeReturnTo(input as string | null | undefined, "/discover")).toBe(
      "/discover",
    );
    expect(
      sanitizeReturnTo(input as string | null | undefined, "/preferences"),
    ).toBe("/preferences");
  });
});
