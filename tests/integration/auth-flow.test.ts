import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

function extractCookieToken(setCookie: string | null, name: string): string | null {
  if (!setCookie) return null;
  const regex = new RegExp(`${name}=([^;]+)`);
  const match = regex.exec(setCookie);
  return match?.[1] ?? null;
}

describe("authentication flow integration (service + route handlers)", () => {
  let tempDir: string;
  let tempDbPath: string;
  let databaseUrl: string;
  let testPrisma: PrismaClient;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalAppOrigin = process.env.APP_ORIGIN;

  let registerPOST: (req: Request) => Promise<Response>;
  let loginPOST: (req: Request) => Promise<Response>;
  let logoutPOST: (req: Request) => Promise<Response>;
  let meGET: () => Promise<Response>;
  let assertOwnership: (resourceUserId: string | null | undefined, principalUserId: string) => void;
  let AppErrorClass: typeof import("@/server/errors").AppError;
  let sha256Hex: (value: string) => string;
  let resetRateLimiterForTests: () => void;

  const mockCookieStore = new Map<string, string>();

  beforeAll(async () => {
    tempDir = mkdtempSync(path.join(tmpdir(), "twiggy-genie-auth-"));
    tempDbPath = path.join(tempDir, "auth.db");
    databaseUrl = `file:${tempDbPath}`;

    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
    });

    process.env.DATABASE_URL = databaseUrl;
    process.env.APP_ORIGIN = "http://localhost:3000";

    vi.resetModules();

    const g = globalThis as unknown as { prisma?: PrismaClient };
    await g.prisma?.$disconnect();
    delete g.prisma;

    // Mock next/headers cookies() so route handlers and session helpers work inside Vitest.
    vi.doMock("next/headers", () => ({
      cookies: async () => ({
        get: (name: string) => {
          const value = mockCookieStore.get(name);
          return value !== undefined ? { name, value } : undefined;
        },
        set: () => {},
        delete: () => {},
      }),
    }));

    const dbMod = await import("@/server/db");
    testPrisma = dbMod.prisma;

    const regMod = await import("@/app/api/v1/auth/register/route");
    registerPOST = regMod.POST;

    const loginMod = await import("@/app/api/v1/auth/login/route");
    loginPOST = loginMod.POST;

    const logoutMod = await import("@/app/api/v1/auth/logout/route");
    logoutPOST = logoutMod.POST;

    const meMod = await import("@/app/api/v1/auth/me/route");
    meGET = meMod.GET;

    const errMod = await import("@/server/errors");
    AppErrorClass = errMod.AppError;

    const authSvc = await import("@/server/services/auth-service");
    assertOwnership = authSvc.assertOwnership;

    const tokenMod = await import("@/server/auth/tokens");
    sha256Hex = tokenMod.sha256Hex;

    const rlMod = await import("@/server/security/rate-limit");
    resetRateLimiterForTests = rlMod.resetRateLimiterForTests;
  });

  beforeEach(() => {
    mockCookieStore.clear();
    resetRateLimiterForTests?.();
  });

  afterAll(async () => {
    await testPrisma?.$disconnect();
    const g = globalThis as unknown as { prisma?: PrismaClient };
    delete g.prisma;
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalAppOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = originalAppOrigin;
    }
    vi.doUnmock("next/headers");
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("rejects registration with unexpected extra fields (strict Zod)", async () => {
    const req = new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.10",
      },
      body: JSON.stringify({
        name: "Mallory",
        email: "mallory@twiggygenie.local",
        password: "a-very-safe-passphrase",
        role: "admin",
      }),
    });

    const res = await registerPOST(req);
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("registers a user with scrypt password hash, hashed session token, HttpOnly cookie, and /preferences redirect", async () => {
    const passphrase = "editorial-tamarind-passphrase";
    const req = new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.11",
      },
      body: JSON.stringify({
        name: "Asha Diner",
        email: "Asha@TwiggyGenie.Local",
        password: passphrase,
      }),
    });

    const res = await registerPOST(req);
    const body = await res.json();
    const setCookie = res.headers.get("set-cookie");

    expect(res.status).toBe(201);
    expect(body.data.redirectTo).toBe("/preferences");
    expect(body.data.user.email).toBe("asha@twiggygenie.local");
    expect(body.data.user.passwordHash).toBeUndefined();
    expect(setCookie).toContain("tg_session=");
    expect(setCookie?.toLowerCase()).toContain("httponly");
    expect(setCookie?.toLowerCase()).toContain("samesite=lax");

    const rawToken = extractCookieToken(setCookie, "tg_session");
    expect(rawToken).toBeTruthy();

    const dbUser = await testPrisma.user.findUnique({
      where: { email: "asha@twiggygenie.local" },
    });
    expect(dbUser).not.toBeNull();
    expect(dbUser?.passwordHash).not.toBe(passphrase);
    expect(dbUser?.passwordHash).toMatch(/^scrypt\$16384\$8\$1\$/);

    const dbSession = await testPrisma.session.findUnique({
      where: { tokenHash: sha256Hex(rawToken!) },
    });
    expect(dbSession).not.toBeNull();
    expect(dbSession?.tokenHash).not.toBe(rawToken);
    expect(dbSession?.revokedAt).toBeNull();

    // Verify duplicate email returns 409 EMAIL_ALREADY_REGISTERED
    const dupReq = new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.11",
      },
      body: JSON.stringify({
        name: "Asha Duplicate",
        email: "asha@twiggygenie.local",
        password: passphrase,
      }),
    });
    const dupRes = await registerPOST(dupReq);
    const dupJson = await dupRes.json();
    expect(dupRes.status).toBe(409);
    expect(dupJson.error.code).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("returns identical generic 401 INVALID_CREDENTIALS for unknown email and wrong password", async () => {
    const wrongPassReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.12",
      },
      body: JSON.stringify({
        email: "asha@twiggygenie.local",
        password: "incorrect-password-123",
      }),
    });
    const wrongPassRes = await loginPOST(wrongPassReq);
    const wrongPassJson = await wrongPassRes.json();

    const unknownEmailReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.12",
      },
      body: JSON.stringify({
        email: "nobody@twiggygenie.local",
        password: "incorrect-password-123",
      }),
    });
    const unknownEmailRes = await loginPOST(unknownEmailReq);
    const unknownEmailJson = await unknownEmailRes.json();

    expect(wrongPassRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(wrongPassJson.error.code).toBe("INVALID_CREDENTIALS");
    expect(unknownEmailJson.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrongPassJson.error.message).toBe(unknownEmailJson.error.message);
  });

  it("signs in with /discover default redirect, sanitizes returnTo, supports /me, and revokes on logout", async () => {
    const evilRedirectReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.13",
      },
      body: JSON.stringify({
        email: "asha@twiggygenie.local",
        password: "editorial-tamarind-passphrase",
        returnTo: "https://evil.com/phish",
      }),
    });
    const evilRes = await loginPOST(evilRedirectReq);
    const evilJson = await evilRes.json();
    expect(evilRes.status).toBe(200);
    expect(evilJson.data.redirectTo).toBe("/discover");

    const validRedirectReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.13",
      },
      body: JSON.stringify({
        email: "asha@twiggygenie.local",
        password: "editorial-tamarind-passphrase",
        returnTo: "/concierge",
      }),
    });
    const validRes = await loginPOST(validRedirectReq);
    const validJson = await validRes.json();
    expect(validRes.status).toBe(200);
    expect(validJson.data.redirectTo).toBe("/concierge");

    const rawToken = extractCookieToken(validRes.headers.get("set-cookie"), "tg_session");
    expect(rawToken).toBeTruthy();

    // Unauthenticated /me returns 401
    const unauthMe = await meGET();
    expect(unauthMe.status).toBe(401);

    // Authenticated /me returns 200 without passwordHash
    mockCookieStore.set("tg_session", rawToken!);
    const authMe = await meGET();
    const authMeJson = await authMe.json();
    expect(authMe.status).toBe(200);
    expect(authMeJson.data.user.email).toBe("asha@twiggygenie.local");
    expect(authMeJson.data.user.passwordHash).toBeUndefined();

    // Logout revokes DB session and clears cookie
    const logoutRes = await logoutPOST(
      new Request("http://localhost:3000/api/v1/auth/logout", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      }),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("tg_session=;");

    const revokedSession = await testPrisma.session.findUnique({
      where: { tokenHash: sha256Hex(rawToken!) },
    });
    expect(revokedSession?.revokedAt).not.toBeNull();

    // Subsequent /me with revoked token fails with 401
    const afterLogoutMe = await meGET();
    expect(afterLogoutMe.status).toBe(401);
  });

  it("enforces ownership check returning 404 NOT_FOUND for cross-user access", () => {
    expect(() => assertOwnership("user-a", "user-a")).not.toThrow();

    let caught: unknown;
    try {
      assertOwnership("user-b", "user-a");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AppErrorClass);
    expect((caught as InstanceType<typeof AppErrorClass>).code).toBe("NOT_FOUND");
    expect((caught as InstanceType<typeof AppErrorClass>).status).toBe(404);
  });

  it("records audit events without leaking passwords or session tokens", async () => {
    const events = await testPrisma.auditEvent.findMany({
      orderBy: { createdAt: "asc" },
    });
    const actions = events.map((e) => e.action);
    expect(actions).toContain("auth.register");
    expect(actions).toContain("auth.login_failed");
    expect(actions).toContain("auth.login");
    expect(actions).toContain("auth.logout");

    for (const event of events) {
      const meta = event.metaJson ?? "";
      expect(meta).not.toContain("editorial-tamarind-passphrase");
      expect(meta).not.toContain("incorrect-password-123");
      expect(meta).not.toContain("tg_session");
      expect(meta).not.toContain("scrypt$");
    }
  });
});
