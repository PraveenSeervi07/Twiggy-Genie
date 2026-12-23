import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { seedCatalog } from "../../prisma/seed-catalog";

describe("INTL-05 Dish Comparison & INTL-06 Budget Optimizer integration", () => {
  let tempDir: string;
  let testPrisma: PrismaClient;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalAppOrigin = process.env.APP_ORIGIN;
  const mockCookieStore = new Map<string, string>();

  let userId: string;
  let userToken: string;

  let comparePOST: (req: Request) => Promise<Response>;
  let optimizerPOST: (req: Request) => Promise<Response>;
  let addToCart: typeof import("@/server/services/cart-service").addToCart;
  let clearCart: typeof import("@/server/services/cart-service").clearCart;
  let updateUserPreferences: typeof import("@/server/services/preferences-service").updateUserPreferences;
  let resetRateLimiterForTests: () => void;

  let jainDish1Id: string;
  let jainDish2Id: string;
  let peanutDishId: string;
  let missingPrepDishId: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(path.join(tmpdir(), "twiggy-genie-p5-"));
    const tempDbPath = path.join(tempDir, "phase5.db");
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
      name: "Phase 5 Diner",
      email: "phase5@twiggygenie.local",
      password: "safe-test-passphrase-5",
    });
    userId = reg.user.id;
    userToken = reg.sessionToken;

    const prefSvc = await import("@/server/services/preferences-service");
    updateUserPreferences = prefSvc.updateUserPreferences;

    const cartSvc = await import("@/server/services/cart-service");
    addToCart = cartSvc.addToCart;
    clearCart = cartSvc.clearCart;

    const cmpMod = await import("@/app/api/v1/dishes/compare/route");
    comparePOST = cmpMod.POST;

    const optMod = await import("@/app/api/v1/budget-optimizer/route");
    optimizerPOST = optMod.POST;

    const rlMod = await import("@/server/security/rate-limit");
    resetRateLimiterForTests = rlMod.resetRateLimiterForTests;

    const sattvic = await testPrisma.restaurant.findUniqueOrThrow({
      where: { slug: "sattvic-bistro-indiranagar" },
      include: { dishes: true },
    });
    jainDish1Id = sattvic.dishes.find((d) => d.slug === "jain-ghee-roast-dosa")!.id;
    jainDish2Id = sattvic.dishes.find((d) => d.slug === "temple-puliogare-bowl")!.id;
    peanutDishId = sattvic.dishes.find((d) => d.slug === "sattvic-bisi-bele-bath")!.id;

    // Create a fixture dish with null prepMinutes & pricePaise = 0 test edge
    const missingPrepDish = await testPrisma.dish.create({
      data: {
        restaurantId: sattvic.id,
        slug: "missing-prep-fixture",
        name: "Missing Prep Fixture",
        category: "starters",
        description: "Dish without dish-level prepMinutes",
        pricePaise: 15_000,
        dietaryType: "jain",
        jainAvailable: true,
        containsOnionGarlic: false,
        allergenConfidence: "unknown",
        prepMinutes: null,
        isAvailable: true,
      },
    });
    missingPrepDishId = missingPrepDish.id;
  });

  beforeEach(async () => {
    mockCookieStore.clear();
    resetRateLimiterForTests();
    await updateUserPreferences(userId, {
      dietaryPreference: "jain",
      allergenExclusions: ["peanuts"],
    });
    await clearCart(userId, "web");
    mockCookieStore.set("tg_session", userToken);
  });

  afterAll(async () => {
    await testPrisma?.$disconnect();
    const g = globalThis as unknown as { prisma?: PrismaClient };
    delete g.prisma;
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
    if (originalAppOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = originalAppOrigin;
    vi.doUnmock("next/headers");
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  });

  const postJson = (url: string, body: unknown) =>
    new Request(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify(body),
    });

  it("compares 2 and 3 dishes, flags missing prep/unknown info, and enforces safety overriding score", async () => {
    // 2 dishes
    const res2 = await comparePOST(
      postJson("http://localhost:3000/api/v1/dishes/compare", {
        dishIds: [jainDish1Id, jainDish2Id],
      }),
    );
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.data.dishes.length).toBe(2);
    expect(json2.data.bestSafeDishId).toBeTruthy();

    // 3 dishes including a peanut-blocked dish and a missing-prep/unknown-allergen dish
    const res3 = await comparePOST(
      postJson("http://localhost:3000/api/v1/dishes/compare", {
        dishIds: [jainDish1Id, peanutDishId, missingPrepDishId],
      }),
    );
    expect(res3.status).toBe(200);
    const json3 = await res3.json();
    expect(json3.data.dishes.length).toBe(3);

    const blocked = json3.data.dishes.find(
      (d: { dishId: string }) => d.dishId === peanutDishId,
    );
    expect(blocked.eligible).toBe(false);
    expect(blocked.matchScore).toBe(0);
    expect(blocked.scoreReasons[0]).toContain("Score set to 0");

    const missingPrep = json3.data.dishes.find(
      (d: { dishId: string }) => d.dishId === missingPrepDishId,
    );
    expect(missingPrep.prepMinutes).toBeNull();
    expect(missingPrep.prepMinutesNote).toContain("Unavailable");
    expect(missingPrep.unavailableFields.length).toBeGreaterThanOrEqual(2);
    expect(json3.data.bestSafeDishId).toBe(jainDish1Id);
  });

  it("optimizes budget meal combinations strictly within INR cap, handles exceeded budget & empty menu, and integrates with cart", async () => {
    // Valid combination under ₹500 in Bengaluru (Jain + no peanuts)
    const okRes = await optimizerPOST(
      postJson("http://localhost:3000/api/v1/budget-optimizer", {
        budgetInr: 500,
        city: "bengaluru",
        dietaryType: "non_veg", // must NOT weaken saved Jain preference
        mealSize: 2,
      }),
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.data.effectivePolicy.dietaryType).toBe("jain");
    expect(okJson.data.combinations.length).toBeGreaterThan(0);

    const firstCombo = okJson.data.combinations[0];
    expect(firstCombo.itemsSubtotalPaise).toBeLessThanOrEqual(50_000);
    expect(firstCombo.orderPricing.totalPaise).toBeGreaterThan(
      firstCombo.itemsSubtotalPaise,
    );

    // Add optimized combo items to cart without placing any order automatically
    for (const item of firstCombo.items) {
      await addToCart(userId, {
        dishId: item.dishId,
        quantity: 1,
        replaceCartIfDifferentRestaurant: false,
        acknowledgeUnknownAllergens: false,
      });
    }
    const ordersCount = await testPrisma.order.count({ where: { userId } });
    expect(ordersCount).toBe(0);

    // Budget exceeded -> clear emptyReason
    const lowBudgetRes = await optimizerPOST(
      postJson("http://localhost:3000/api/v1/budget-optimizer", {
        budgetInr: 50,
        city: "bengaluru",
      }),
    );
    expect(lowBudgetRes.status).toBe(200);
    const lowJson = await lowBudgetRes.json();
    expect(lowJson.data.combinations).toEqual([]);
    expect(lowJson.data.emptyReason).toContain("No safe dishes fit within");

    // Empty / non-existent restaurant menu -> clean emptyReason
    const emptyMenuRes = await optimizerPOST(
      postJson("http://localhost:3000/api/v1/budget-optimizer", {
        budgetInr: 500,
        restaurantSlug: "non-existent-kitchen-slug",
      }),
    );
    expect(emptyMenuRes.status).toBe(200);
    const emptyJson = await emptyMenuRes.json();
    expect(emptyJson.data.combinations).toEqual([]);
    expect(emptyJson.data.emptyReason).toContain("No open restaurants");
  });
});
