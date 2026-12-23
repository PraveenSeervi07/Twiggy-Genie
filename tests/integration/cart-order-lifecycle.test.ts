import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { seedCatalog } from "../../prisma/seed-catalog";

describe("Phase 3 cart, confirmation gate, >₹2,000 step-up, concurrency & lifecycle", () => {
  let tempDir: string;
  let testPrisma: PrismaClient;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalAppOrigin = process.env.APP_ORIGIN;
  const originalDemoControls = process.env.ENABLE_DEMO_CONTROLS;
  const mockCookieStore = new Map<string, string>();

  let userAToken: string;
  let userAId: string;
  let userBToken: string;

  let cartGET: () => Promise<Response>;
  let cartClearDELETE: (req: Request) => Promise<Response>;
  let cartAddPOST: (req: Request) => Promise<Response>;
  let cartItemPATCH: (
    req: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => Promise<Response>;
  let cartItemDELETE: (
    req: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => Promise<Response>;

  let previewPOST: (req: Request) => Promise<Response>;
  let highValuePOST: (req: Request) => Promise<Response>;
  let ordersGET: () => Promise<Response>;
  let placeOrderPOST: (req: Request) => Promise<Response>;
  let orderDetailGET: (
    req: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => Promise<Response>;
  let orderCancelPOST: (
    req: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => Promise<Response>;
  let orderAdvanceDemoPOST: (
    req: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => Promise<Response>;

  let updateUserPreferences: (
    userId: string,
    input: {
      dietaryPreference?: "jain" | "veg" | "eggetarian" | "non_veg";
      allergenExclusions?: Array<"peanuts" | "dairy">;
    },
  ) => Promise<unknown>;
  let sha256Hex: (value: string) => string;
  let resetRateLimiterForTests: () => void;

  // Dish fixtures looked up from curated catalog
  let jainSafeDishId: string;
  let secondSameRestDishId: string;
  let peanutDishId: string;
  let nonVegDishId: string;
  let otherRestaurantDishId: string;
  let unknownAllergenDishId: string;
  let closedRestaurantDishId: string;
  let highValueFeastDishId: string;
  let boundaryDishId: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(path.join(tmpdir(), "twiggy-genie-p3-"));
    const tempDbPath = path.join(tempDir, "phase3.db");
    const databaseUrl = `file:${tempDbPath}`;

    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
    });

    process.env.DATABASE_URL = databaseUrl;
    process.env.APP_ORIGIN = "http://localhost:3000";
    process.env.ENABLE_DEMO_CONTROLS = "true";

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
    const regA = await authSvc.registerUser({
      name: "User A",
      email: "usera-p3@twiggygenie.local",
      password: "safe-test-passphrase-a",
    });
    userAToken = regA.sessionToken;
    userAId = regA.user.id;

    const regB = await authSvc.registerUser({
      name: "User B",
      email: "userb-p3@twiggygenie.local",
      password: "safe-test-passphrase-b",
    });
    userBToken = regB.sessionToken;

    const prefSvc = await import("@/server/services/preferences-service");
    updateUserPreferences = prefSvc.updateUserPreferences;

    const tokMod = await import("@/server/auth/tokens");
    sha256Hex = tokMod.sha256Hex;

    const rlMod = await import("@/server/security/rate-limit");
    resetRateLimiterForTests = rlMod.resetRateLimiterForTests;

    const cartMod = await import("@/app/api/v1/cart/route");
    cartGET = cartMod.GET;
    cartClearDELETE = cartMod.DELETE;
    const cartItemsMod = await import("@/app/api/v1/cart/items/route");
    cartAddPOST = cartItemsMod.POST;
    const cartItemMod = await import("@/app/api/v1/cart/items/[id]/route");
    cartItemPATCH = cartItemMod.PATCH;
    cartItemDELETE = cartItemMod.DELETE;

    const previewMod = await import("@/app/api/v1/orders/preview/route");
    previewPOST = previewMod.POST;
    const hvMod = await import("@/app/api/v1/orders/confirm-high-value/route");
    highValuePOST = hvMod.POST;
    const ordersMod = await import("@/app/api/v1/orders/route");
    ordersGET = ordersMod.GET;
    placeOrderPOST = ordersMod.POST;
    const orderDetailMod = await import("@/app/api/v1/orders/[id]/route");
    orderDetailGET = orderDetailMod.GET;
    const orderCancelMod = await import("@/app/api/v1/orders/[id]/cancel/route");
    orderCancelPOST = orderCancelMod.POST;
    const orderDemoMod = await import("@/app/api/v1/orders/[id]/advance-demo/route");
    orderAdvanceDemoPOST = orderDemoMod.POST;

    // Look up seeded dishes + create 1 exact ₹2,000.00 boundary fixture dish
    const sattvic = await testPrisma.restaurant.findUniqueOrThrow({
      where: { slug: "sattvic-bistro-indiranagar" },
      include: { dishes: true },
    });
    jainSafeDishId = sattvic.dishes.find((d) => d.slug === "jain-ghee-roast-dosa")!.id;
    secondSameRestDishId = sattvic.dishes.find((d) => d.slug === "temple-puliogare-bowl")!.id;
    peanutDishId = sattvic.dishes.find((d) => d.slug === "sattvic-bisi-bele-bath")!.id;
    unknownAllergenDishId = sattvic.dishes.find((d) => d.slug === "daily-chef-tiffin-platter")!.id;

    const hearth = await testPrisma.restaurant.findUniqueOrThrow({
      where: { slug: "koramangala-hearth-kitchen" },
      include: { dishes: true },
    });
    nonVegDishId = hearth.dishes.find((d) => d.slug === "smoked-chicken-korma-bowl")!.id;
    otherRestaurantDishId = nonVegDishId;
    highValueFeastDishId = hearth.dishes.find((d) => d.slug === "bengaluru-family-roast-feast")!.id;

    const closed = await testPrisma.restaurant.findUniqueOrThrow({
      where: { slug: "malleswaram-tiffin-room" },
      include: { dishes: true },
    });
    closedRestaurantDishId = closed.dishes[0]!.id;

    // Exact boundary restaurant (0 fees, 1 dish at 190476 paise + 5% GST = 200000 paise)
    const boundaryRest = await testPrisma.restaurant.create({
      data: {
        slug: "exact-boundary-kitchen",
        name: "Exact Boundary Kitchen",
        city: "bengaluru",
        locality: "Test",
        cuisineTags: JSON.stringify(["test"]),
        description: "Exact ₹2,000.00 boundary test kitchen",
        rating: 4.5,
        avgPrepMinutes: 20,
        priceTier: 3,
        deliveryFeePaise: 0,
        packagingFeePaise: 0,
        isOpen: true,
        supportsJain: true,
        dataProvenance: "integration_test_fixture",
      },
    });
    const boundaryDish = await testPrisma.dish.create({
      data: {
        restaurantId: boundaryRest.id,
        slug: "exact-2000-thali",
        name: "Exact 2000 Thali",
        category: "combos",
        description: "Exact ₹2,000.00 total after 5% GST",
        pricePaise: 190_476,
        dietaryType: "jain",
        jainAvailable: true,
        containsOnionGarlic: false,
        allergenConfidence: "verified",
        isAvailable: true,
      },
    });
    boundaryDishId = boundaryDish.id;
  });

  beforeEach(async () => {
    mockCookieStore.clear();
    resetRateLimiterForTests();
    await updateUserPreferences(userAId, {
      dietaryPreference: "non_veg",
      allergenExclusions: [],
    });
    mockCookieStore.set("tg_session", userAToken);
    await cartClearDELETE(
      new Request("http://localhost:3000/api/v1/cart", {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
    );
  });

  afterAll(async () => {
    await testPrisma?.$disconnect();
    const g = globalThis as unknown as { prisma?: PrismaClient };
    delete g.prisma;
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
    if (originalAppOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = originalAppOrigin;
    if (originalDemoControls === undefined) delete process.env.ENABLE_DEMO_CONTROLS;
    else process.env.ENABLE_DEMO_CONTROLS = originalDemoControls;
    vi.doUnmock("next/headers");
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  });

  const postJson = (url: string, body: unknown) =>
    new Request(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-real-ip": "203.0.113.50",
      },
      body: JSON.stringify(body),
    });

  it("enforces cart add/increment, PATCH replace, remove, clear, closed restaurant, and single-restaurant conflict", async () => {
    // Closed restaurant rejected
    const closedRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: closedRestaurantDishId,
        quantity: 1,
      }),
    );
    expect(closedRes.status).toBe(409);
    expect((await closedRes.json()).error.code).toBe("RESTAURANT_CLOSED");

    // Add quantity 2 -> increments to 3
    const add1 = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: jainSafeDishId,
        quantity: 2,
      }),
    );
    expect(add1.status).toBe(200);
    const add2 = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: jainSafeDishId,
        quantity: 1,
      }),
    );
    const add2Json = await add2.json();
    expect(add2Json.data.cart.items[0].quantity).toBe(3);

    const itemId = add2Json.data.cart.items[0].id as string;

    // PATCH replaces quantity to 1
    const patchRes = await cartItemPATCH(
      new Request(`http://localhost:3000/api/v1/cart/items/${itemId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ quantity: 1 }),
      }),
      { params: Promise.resolve({ id: itemId }) },
    );
    expect((await patchRes.json()).data.cart.items[0].quantity).toBe(1);

    // Different restaurant rejected without replace flag
    const conflictRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: otherRestaurantDishId,
        quantity: 1,
      }),
    );
    expect(conflictRes.status).toBe(409);
    expect((await conflictRes.json()).error.code).toBe("RESTAURANT_CONFLICT");

    // Explicit replace switches restaurant cleanly
    const replaceRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: otherRestaurantDishId,
        quantity: 1,
        replaceCartIfDifferentRestaurant: true,
      }),
    );
    const replaceJson = await replaceRes.json();
    expect(replaceRes.status).toBe(200);
    expect(replaceJson.data.cart.items.length).toBe(1);
    expect(replaceJson.data.cart.items[0].dishId).toBe(otherRestaurantDishId);

    // Delete item clears restaurantId when empty
    const newItemId = replaceJson.data.cart.items[0].id as string;
    const delRes = await cartItemDELETE(
      new Request(`http://localhost:3000/api/v1/cart/items/${newItemId}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: newItemId }) },
    );
    const delJson = await delRes.json();
    expect(delJson.data.cart.items.length).toBe(0);
    expect(delJson.data.cart.restaurant).toBeNull();
  });

  it("blocks dietary, allergen, and unacknowledged unknown-allergen additions server-side", async () => {
    await updateUserPreferences(userAId, {
      dietaryPreference: "jain",
      allergenExclusions: ["peanuts"],
    });

    const nonVegRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: nonVegDishId,
        quantity: 1,
      }),
    );
    expect(nonVegRes.status).toBe(422);
    expect((await nonVegRes.json()).error.code).toBe("DIETARY_POLICY_VIOLATION");

    const peanutRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: peanutDishId,
        quantity: 1,
      }),
    );
    expect(peanutRes.status).toBe(422);
    expect((await peanutRes.json()).error.code).toBe("ALLERGEN_POLICY_VIOLATION");

    // Temporarily switch to veg to test unknown allergen dish
    await updateUserPreferences(userAId, {
      dietaryPreference: "veg",
      allergenExclusions: ["peanuts"],
    });

    const unackRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: unknownAllergenDishId,
        quantity: 1,
      }),
    );
    expect(unackRes.status).toBe(422);
    expect((await unackRes.json()).error.code).toBe("UNKNOWN_ALLERGENS_UNACKNOWLEDGED");

    const ackRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: unknownAllergenDishId,
        quantity: 1,
        acknowledgeUnknownAllergens: true,
      }),
    );
    expect(ackRes.status).toBe(200);
  });

  it("blocks A -> B -> A confirmation revival, superseded previews, expiry, replay, and policy drift", async () => {
    // State A: qty 1
    const addRes = await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: jainSafeDishId,
        quantity: 1,
      }),
    );
    const itemId = (await addRes.json()).data.cart.items[0].id as string;

    const previewA1 = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const cnfA1 = (await previewA1.json()).data.preview.confirmationId as string;

    // Supersede with new preview -> cnfA1 invalidated
    const previewA2 = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const cnfA2 = (await previewA2.json()).data.preview.confirmationId as string;

    const supersededPlace = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", { confirmationId: cnfA1 }),
    );
    expect(supersededPlace.status).toBe(409);
    expect((await supersededPlace.json()).error.code).toBe("CONFIRMATION_INVALIDATED");

    // A -> B -> A cart mutation: qty 1 -> 2 -> 1 must keep cnfA2 invalidated!
    await cartItemPATCH(
      new Request(`http://localhost:3000/api/v1/cart/items/${itemId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ quantity: 2 }),
      }),
      { params: Promise.resolve({ id: itemId }) },
    );
    await cartItemPATCH(
      new Request(`http://localhost:3000/api/v1/cart/items/${itemId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ quantity: 1 }),
      }),
      { params: Promise.resolve({ id: itemId }) },
    );

    const abaPlace = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", { confirmationId: cnfA2 }),
    );
    expect(abaPlace.status).toBe(409);
    expect((await abaPlace.json()).error.code).toBe("CONFIRMATION_INVALIDATED");

    // Expired confirmation rejected
    const previewExp = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const cnfExp = (await previewExp.json()).data.preview.confirmationId as string;
    await testPrisma.orderConfirmation.update({
      where: { tokenHash: sha256Hex(cnfExp) },
      data: { expiresAt: new Date(Date.now() - 10_000) },
    });
    const expPlace = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", { confirmationId: cnfExp }),
    );
    expect(expPlace.status).toBe(409);
    expect((await expPlace.json()).error.code).toBe("CONFIRMATION_EXPIRED");

    // Policy drift between preview and placement (non_veg item added -> user switches to jain -> place rejected)
    await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: nonVegDishId,
        quantity: 1,
        replaceCartIfDifferentRestaurant: true,
      }),
    );
    const previewDrift = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const cnfDrift = (await previewDrift.json()).data.preview.confirmationId as string;

    await updateUserPreferences(userAId, { dietaryPreference: "jain" });
    const driftPlace = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", { confirmationId: cnfDrift }),
    );
    expect(driftPlace.status).toBe(422);
    expect((await driftPlace.json()).error.code).toBe("DIETARY_POLICY_VIOLATION");
  });

  it("enforces exact ₹2,000 boundary, >₹2,000 step-up verification, and concurrent Promise.all race safety", async () => {
    // 1) Exact 200,000 paise (₹2,000.00) does NOT require high-value step-up
    await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: boundaryDishId,
        quantity: 1,
      }),
    );
    const boundaryPreview = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const bpJson = await boundaryPreview.json();
    expect(bpJson.data.preview.pricing.totalPaise).toBe(200_000);
    expect(bpJson.data.preview.requiresHighValueConfirmation).toBe(false);

    // Concurrent race on exact boundary confirmationId -> exactly 1 succeeds!
    const [race1, race2] = await Promise.all([
      placeOrderPOST(
        postJson("http://localhost:3000/api/v1/orders", {
          confirmationId: bpJson.data.preview.confirmationId,
        }),
      ),
      placeOrderPOST(
        postJson("http://localhost:3000/api/v1/orders", {
          confirmationId: bpJson.data.preview.confirmationId,
        }),
      ),
    ]);
    const statuses = [race1.status, race2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // Replay after success -> 409 CONFIRMATION_ALREADY_USED
    const replayRes = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", {
        confirmationId: bpJson.data.preview.confirmationId,
      }),
    );
    expect(replayRes.status).toBe(409);

    // 2) > ₹2,000.00 requires explicit high-value step-up
    await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: highValueFeastDishId,
        quantity: 1,
      }),
    );
    const hvPreviewRes = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const hvPreview = (await hvPreviewRes.json()).data.preview;
    expect(hvPreview.pricing.totalPaise).toBeGreaterThan(200_000);
    expect(hvPreview.requiresHighValueConfirmation).toBe(true);

    // Placing without step-up token fails
    const noHvRes = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", {
        confirmationId: hvPreview.confirmationId,
      }),
    );
    expect(noHvRes.status).toBe(409);
    expect((await noHvRes.json()).error.code).toBe("HIGH_VALUE_CONFIRMATION_REQUIRED");

    // Wrong acknowledgedTotalPaise fails
    const mismatchRes = await highValuePOST(
      postJson("http://localhost:3000/api/v1/orders/confirm-high-value", {
        confirmationId: hvPreview.confirmationId,
        acknowledgedTotalPaise: hvPreview.pricing.totalPaise - 1,
        confirmed: true,
      }),
    );
    expect(mismatchRes.status).toBe(409);
    expect((await mismatchRes.json()).error.code).toBe("HIGH_VALUE_AMOUNT_MISMATCH");

    // Valid step-up succeeds
    const okHvRes = await highValuePOST(
      postJson("http://localhost:3000/api/v1/orders/confirm-high-value", {
        confirmationId: hvPreview.confirmationId,
        acknowledgedTotalPaise: hvPreview.pricing.totalPaise,
        confirmed: true,
      }),
    );
    expect(okHvRes.status).toBe(200);
    const hvToken = (await okHvRes.json()).data.confirmation.highValueConfirmationToken as string;

    // Double-issuance of step-up token rejected
    const doubleHvRes = await highValuePOST(
      postJson("http://localhost:3000/api/v1/orders/confirm-high-value", {
        confirmationId: hvPreview.confirmationId,
        acknowledgedTotalPaise: hvPreview.pricing.totalPaise,
        confirmed: true,
      }),
    );
    expect(doubleHvRes.status).toBe(409);
    expect((await doubleHvRes.json()).error.code).toBe("HIGH_VALUE_ALREADY_CONFIRMED");

    // Place order with valid confirmationId + hvToken succeeds
    const placedHv = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", {
        confirmationId: hvPreview.confirmationId,
        highValueConfirmationToken: hvToken,
      }),
    );
    expect(placedHv.status).toBe(201);
    const placedJson = await placedHv.json();
    expect(placedJson.data.order.highValueVerified).toBe(true);
    expect(placedJson.data.order.status).toBe("confirmed");
  });

  it("enforces owner isolation (IDOR), cancellation window, demo progression, and audit redaction", async () => {
    await cartAddPOST(
      postJson("http://localhost:3000/api/v1/cart/items", {
        dishId: secondSameRestDishId,
        quantity: 1,
      }),
    );
    const pRes = await previewPOST(
      postJson("http://localhost:3000/api/v1/orders/preview", {}),
    );
    const cnf = (await pRes.json()).data.preview.confirmationId as string;
    const oRes = await placeOrderPOST(
      postJson("http://localhost:3000/api/v1/orders", { confirmationId: cnf }),
    );
    const orderId = (await oRes.json()).data.order.id as string;

    // User B cannot view, advance, or cancel User A's order
    mockCookieStore.set("tg_session", userBToken);
    const idorGet = await orderDetailGET(
      new Request(`http://localhost:3000/api/v1/orders/${orderId}`),
      { params: Promise.resolve({ id: orderId }) },
    );
    expect(idorGet.status).toBe(404);

    const idorCancel = await orderCancelPOST(
      postJson(`http://localhost:3000/api/v1/orders/${orderId}/cancel`, {}),
      { params: Promise.resolve({ id: orderId }) },
    );
    expect(idorCancel.status).toBe(404);

    // User A advances confirmed -> preparing -> out_for_delivery, then cancel rejects
    mockCookieStore.set("tg_session", userAToken);
    const adv1 = await orderAdvanceDemoPOST(
      postJson(`http://localhost:3000/api/v1/orders/${orderId}/advance-demo`, {}),
      { params: Promise.resolve({ id: orderId }) },
    );
    expect((await adv1.json()).data.order.status).toBe("preparing");

    const adv2 = await orderAdvanceDemoPOST(
      postJson(`http://localhost:3000/api/v1/orders/${orderId}/advance-demo`, {}),
      { params: Promise.resolve({ id: orderId }) },
    );
    expect((await adv2.json()).data.order.status).toBe("out_for_delivery");

    const lateCancel = await orderCancelPOST(
      postJson(`http://localhost:3000/api/v1/orders/${orderId}/cancel`, {
        reason: "Changed mind",
      }),
      { params: Promise.resolve({ id: orderId }) },
    );
    expect(lateCancel.status).toBe(409);
    expect((await lateCancel.json()).error.code).toBe("ORDER_NOT_CANCELLABLE");

    // Verify listOrders and cartGET
    const listRes = await ordersGET();
    expect(listRes.status).toBe(200);
    expect((await listRes.json()).data.orders.length).toBeGreaterThan(0);

    const cartRes = await cartGET();
    expect((await cartRes.json()).data.cart.items.length).toBe(0);

    // Verify AuditEvents contain zero raw cnf_ or hv_ tokens
    const auditRows = await testPrisma.auditEvent.findMany();
    for (const row of auditRows) {
      const meta = row.metaJson ?? "";
      expect(meta).not.toMatch(/cnf_[A-Za-z0-9_-]{8,}/);
      expect(meta).not.toMatch(/hv_[A-Za-z0-9_-]{8,}/);
    }
  });
});
