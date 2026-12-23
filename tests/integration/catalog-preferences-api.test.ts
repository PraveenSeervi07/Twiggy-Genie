import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { seedCatalog } from "../../prisma/seed-catalog";

describe("catalog & preferences API integration", () => {
  let tempDir: string;
  let testPrisma: PrismaClient;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalAppOrigin = process.env.APP_ORIGIN;
  const mockCookieStore = new Map<string, string>();

  let prefsGET: () => Promise<Response>;
  let prefsPATCH: (req: Request) => Promise<Response>;
  let restaurantsGET: (req: Request) => Promise<Response>;
  let menuGET: (
    req: Request,
    context: { params: Promise<{ slug: string }> },
  ) => Promise<Response>;
  let userToken: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(path.join(tmpdir(), "twiggy-genie-cat-api-"));
    const tempDbPath = path.join(tempDir, "cat-api.db");
    const databaseUrl = `file:${tempDbPath}`;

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
    await seedCatalog(testPrisma);

    const authSvc = await import("@/server/services/auth-service");
    const reg = await authSvc.registerUser({
      name: "Meera Test",
      email: "meera@twiggygenie.local",
      password: "safe-test-passphrase-123",
    });
    userToken = reg.sessionToken;

    const pMod = await import("@/app/api/v1/preferences/route");
    prefsGET = pMod.GET;
    prefsPATCH = pMod.PATCH;

    const rMod = await import("@/app/api/v1/restaurants/route");
    restaurantsGET = rMod.GET;

    const mMod = await import("@/app/api/v1/restaurants/[slug]/route");
    menuGET = mMod.GET;
  });

  beforeEach(() => {
    mockCookieStore.clear();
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

  it("protects GET/PATCH /api/v1/preferences with 401 when unauthenticated", async () => {
    const getRes = await prefsGET();
    expect(getRes.status).toBe(401);

    const patchRes = await prefsPATCH(
      new Request("http://localhost:3000/api/v1/preferences", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ dietaryPreference: "jain" }),
      }),
    );
    expect(patchRes.status).toBe(401);
  });

  it("persists saved dietary & allergen preferences and enforces them automatically in discovery", async () => {
    mockCookieStore.set("tg_session", userToken);

    const patchRes = await prefsPATCH(
      new Request("http://localhost:3000/api/v1/preferences", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          defaultCity: "bengaluru",
          dietaryPreference: "jain",
          allergenExclusions: ["peanuts"],
          defaultBudgetInr: 450,
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.data.preferences).toMatchObject({
      defaultCity: "bengaluru",
      dietaryPreference: "jain",
      allergenExclusions: ["peanuts"],
      defaultBudgetInr: 450,
    });

    // Attempting to pass dietaryType=non_veg cannot weaken saved Jain preference
    const discRes = await restaurantsGET(
      new Request(
        "http://localhost:3000/api/v1/restaurants?city=bengaluru&dietaryType=non_veg",
      ),
    );
    expect(discRes.status).toBe(200);
    const discJson = await discRes.json();
    expect(discJson.data.effectivePolicy.dietaryType).toBe("jain");
    expect(discJson.data.effectivePolicy.excludeAllergens).toEqual(["peanuts"]);
    expect(discJson.data.items.length).toBeGreaterThan(0);

    // Menu endpoint separates unknown-allergen dish into needsVerificationDishes
    const menuRes = await menuGET(
      new Request(
        "http://localhost:3000/api/v1/restaurants/sattvic-bistro-indiranagar",
      ),
      { params: Promise.resolve({ slug: "sattvic-bistro-indiranagar" }) },
    );
    expect(menuRes.status).toBe(200);
    const menuJson = await menuRes.json();
    for (const dish of menuJson.data.safeDishes) {
      expect(dish.dietaryType).toBe("jain");
      expect(dish.containsOnionGarlic).toBe(false);
      expect(dish.allergens.some((a: { allergen: string }) => a.allergen === "peanuts")).toBe(
        false,
      );
    }
  });

  it("filters by city, budget ceiling, openOnly, and returns 404 for unknown slug", async () => {
    const res = await restaurantsGET(
      new Request(
        "http://localhost:3000/api/v1/restaurants?city=mumbai&openOnly=true&maxPriceInr=250",
      ),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.items.length).toBeGreaterThan(0);
    for (const r of json.data.items) {
      expect(r.city).toBe("mumbai");
      expect(r.isOpen).toBe(true);
      expect(r.minSafePricePaise).toBeLessThanOrEqual(25_000);
    }

    const menuRes = await menuGET(
      new Request(
        "http://localhost:3000/api/v1/restaurants/sattvic-bistro-indiranagar?excludeAllergens=peanuts",
      ),
      { params: Promise.resolve({ slug: "sattvic-bistro-indiranagar" }) },
    );
    const menuJson = await menuRes.json();
    expect(menuJson.data.needsVerificationDishes.length).toBe(1);
    expect(menuJson.data.needsVerificationDishes[0].allergenConfidence).toBe("unknown");

    const notFoundRes = await menuGET(
      new Request("http://localhost:3000/api/v1/restaurants/does-not-exist"),
      { params: Promise.resolve({ slug: "does-not-exist" }) },
    );
    expect(notFoundRes.status).toBe(404);
  });
});
