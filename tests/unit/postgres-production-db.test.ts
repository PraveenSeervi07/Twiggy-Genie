import { beforeEach, describe, expect, it, vi } from "vitest";
import { normalizePoolerDatabaseUrl } from "@/server/db";
import { getServerEnv } from "@/server/env";
import { toErrorResponse } from "@/server/errors";
import { resetRateLimiterForTests } from "@/server/security/rate-limit";

describe("PostgreSQL / Neon production configuration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    resetRateLimiterForTests();
  });

  it("appends pgbouncer=true to Neon -pooler URLs when missing and preserves direct URLs", () => {
    const pooled =
      "postgresql://user:pass@ep-cool-river-1234-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";
    const normalized = normalizePoolerDatabaseUrl(pooled);
    expect(normalized).toContain("pgbouncer=true");
    expect(normalized).toContain("sslmode=require");
    expect(normalized).toContain("channel_binding=require");

    const alreadyConfigured =
      "postgresql://user:pass@ep-cool-river-1234-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&pgbouncer=true";
    expect(normalizePoolerDatabaseUrl(alreadyConfigured)).toBe(alreadyConfigured);

    const direct =
      "postgresql://user:pass@ep-cool-river-1234.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";
    expect(normalizePoolerDatabaseUrl(direct)).toBe(direct);

    expect(normalizePoolerDatabaseUrl("file:./dev.db")).toBe("file:./dev.db");
  });

  it("requires a PostgreSQL DATABASE_URL in production without leaking secret values", () => {
    expect(() =>
      getServerEnv({
        NODE_ENV: "production",
      }),
    ).toThrow(/DATABASE_URL/);

    let caughtSqlite: unknown;
    try {
      getServerEnv({
        NODE_ENV: "production",
        DATABASE_URL: "file:./dev.db",
        GEMINI_API_KEY: "AIzaSecretValueNotToLeak",
      });
    } catch (error) {
      caughtSqlite = error;
    }
    expect(caughtSqlite).toBeInstanceOf(Error);
    expect((caughtSqlite as Error).message).toContain("DATABASE_URL");
    expect((caughtSqlite as Error).message).not.toContain("file:./dev.db");
    expect((caughtSqlite as Error).message).not.toContain("AIzaSecretValueNotToLeak");

    const validProd = getServerEnv({
      NODE_ENV: "production",
      DATABASE_URL:
        "postgresql://user:pass@ep-cool-river-pooler.aws.neon.tech/neondb?sslmode=require",
      DIRECT_URL:
        "postgresql://user:pass@ep-cool-river.aws.neon.tech/neondb?sslmode=require",
      APP_ORIGIN: "https://twiggy-genie-ten-gray.vercel.app",
    });
    expect(validProd.DATABASE_URL).toContain("postgresql://");
    expect(validProd.DIRECT_URL).toContain("postgresql://");
  });

  it("maps Prisma PostgreSQL connectivity and schema errors to 503 SERVICE_UNAVAILABLE safely", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    for (const code of ["P1000", "P1001", "P1017", "P2021", "P2024"]) {
      const err = Object.assign(
        new Error(`Secret postgresql://user:secretpass@host/db failed (${code})`),
        { name: "PrismaClientKnownRequestError", code },
      );
      const res = toErrorResponse(err, `req-${code}`);
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.error.code).toBe("SERVICE_UNAVAILABLE");
      expect(JSON.stringify(body)).not.toContain("secretpass");
    }

    expect(spy).toHaveBeenCalledWith("[api_error]", {
      requestId: "req-P1001",
      errorName: "PrismaClientKnownRequestError",
      errorCode: "P1001",
    });
  });

  it("returns 200 ok or 503 degraded from GET /api/health with safe diagnostics", async () => {
    const queryRawMock = vi.fn().mockResolvedValue([{ ok: 1 }]);
    vi.doMock("@/server/db", () => ({
      prisma: { $queryRaw: queryRawMock },
    }));

    const { GET } = await import("@/app/api/health/route");
    const okRes = await GET();
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toMatchObject({
      status: "ok",
      db: "up",
    });

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    queryRawMock.mockRejectedValueOnce(
      Object.assign(
        new Error("Can't reach database server at secret-host:5432"),
        { name: "PrismaClientInitializationError", errorCode: "P1001" },
      ),
    );

    const failRes = await GET();
    expect(failRes.status).toBe(503);
    await expect(failRes.json()).resolves.toMatchObject({
      status: "degraded",
      db: "down",
    });
    expect(spy).toHaveBeenCalledWith("[health_check_failed]", {
      errorName: "PrismaClientInitializationError",
      errorCode: "P1001",
    });
    vi.doUnmock("@/server/db");
  });

  it("handles POST /api/v1/auth/register against PostgreSQL Prisma client and maps init errors to 503", async () => {
    const userCreate = vi.fn().mockResolvedValue({
      id: "usr_pg_1",
      email: "diner@example.com",
      name: "Diner One",
      defaultCity: null,
      dietaryPreference: "non_veg",
      isDemoUser: false,
    });
    const sessionCreate = vi.fn().mockResolvedValue({ id: "sess_1" });
    const auditCreate = vi.fn().mockResolvedValue({ id: "aud_1" });

    vi.doMock("@/server/db", () => ({
      prisma: {
        user: { create: userCreate },
        session: { create: sessionCreate },
        auditEvent: { create: auditCreate },
      },
    }));

    const { POST } = await import("@/app/api/v1/auth/register/route");
    const okReq = new Request("https://twiggy-genie-ten-gray.vercel.app/api/v1/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "twiggy-genie-ten-gray.vercel.app",
        "x-forwarded-proto": "https",
        origin: "https://twiggy-genie-ten-gray.vercel.app",
        "x-real-ip": "198.51.100.1",
      },
      body: JSON.stringify({
        name: "Diner One",
        email: "Diner@Example.com",
        password: "safe-pg-passphrase-2026",
      }),
    });

    const okRes = await POST(okReq);
    expect(okRes.status).toBe(201);
    const okBody = await okRes.json();
    expect(okBody.data.user.email).toBe("diner@example.com");
    expect(userCreate).toHaveBeenCalledTimes(1);
    expect(sessionCreate).toHaveBeenCalledTimes(1);
    expect(auditCreate).toHaveBeenCalledTimes(1);

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    userCreate.mockRejectedValueOnce(
      Object.assign(
        new Error("Error validating datasource `db`: the URL must start with `file:`"),
        { name: "PrismaClientInitializationError", errorCode: "P1012" },
      ),
    );

    const errReq = new Request("https://twiggy-genie-ten-gray.vercel.app/api/v1/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "twiggy-genie-ten-gray.vercel.app",
        "x-forwarded-proto": "https",
        origin: "https://twiggy-genie-ten-gray.vercel.app",
        "x-real-ip": "198.51.100.2",
      },
      body: JSON.stringify({
        name: "Diner Two",
        email: "diner2@example.com",
        password: "safe-pg-passphrase-2026",
      }),
    });

    const errRes = await POST(errReq);
    expect(errRes.status).toBe(503);
    const errBody = await errRes.json();
    expect(errBody.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(errBody.error.message).toBe(
      "Database storage is temporarily unavailable in this environment.",
    );
    expect(spy).toHaveBeenCalled();
    vi.doUnmock("@/server/db");
  });
});
