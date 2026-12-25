import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { sha256Hex } from "@/server/auth/tokens";
import { prisma } from "@/server/db";
import { addToCart, clearCart } from "@/server/services/cart-service";
import { placeOrder, previewOrder } from "@/server/services/order-service";

let userAId = "";
let userBId = "";
let safeDishAId = "";
let safeDishBId = "";

beforeAll(async () => {
  const passwordHash = await hashPassword("ConfSecPass#2026");

  const userA = await prisma.user.upsert({
    where: { email: "conf-sec-a@twiggy.test" },
    update: { dietaryPreference: "non_veg" },
    create: {
      email: "conf-sec-a@twiggy.test",
      name: "Confirmation Security A",
      passwordHash,
      dietaryPreference: "non_veg",
    },
  });
  userAId = userA.id;

  const userB = await prisma.user.upsert({
    where: { email: "conf-sec-b@twiggy.test" },
    update: { dietaryPreference: "non_veg" },
    create: {
      email: "conf-sec-b@twiggy.test",
      name: "Confirmation Security B",
      passwordHash,
      dietaryPreference: "non_veg",
    },
  });
  userBId = userB.id;

  const restaurant = await prisma.restaurant.findFirst({
    where: { isOpen: true },
    include: {
      dishes: {
        where: { isAvailable: true, pricePaise: { lte: 50_000 } },
        take: 2,
      },
    },
  });
  if (!restaurant || restaurant.dishes.length < 2) {
    throw new Error("Seeded open restaurant with >=2 dishes required.");
  }
  safeDishAId = restaurant.dishes[0]!.id;
  safeDishBId = restaurant.dishes[1]!.id;
});

afterAll(async () => {
  if (userAId || userBId) {
    await prisma.user.deleteMany({
      where: { id: { in: [userAId, userBId].filter(Boolean) } },
    });
  }
});

describe("order confirmation security (PostgreSQL)", () => {
  it("1. rejects missing confirmation ID", async () => {
    await clearCart(userAId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    await expect(
      placeOrder(userAId, { confirmationId: "" }, "mcp"),
    ).rejects.toMatchObject({ code: "CONFIRMATION_REQUIRED" });
  }, 90_000);

  it("2. rejects invalid confirmation ID", async () => {
    await clearCart(userAId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    await expect(
      placeOrder(userAId, { confirmationId: "cnf_tampered_invalid_id" }, "mcp"),
    ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
  }, 90_000);

  it("3. rejects expired confirmation ID", async () => {
    await clearCart(userAId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    const preview = await previewOrder(userAId, { acknowledgeUnknownAllergens: true }, "mcp");

    await prisma.orderConfirmation.update({
      where: { tokenHash: sha256Hex(preview.confirmationId) },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await expect(
      placeOrder(userAId, { confirmationId: preview.confirmationId }, "mcp"),
    ).rejects.toMatchObject({ code: "CONFIRMATION_EXPIRED" });
  }, 90_000);

  it("4. rejects confirmation ID belonging to another user", async () => {
    await clearCart(userAId);
    await clearCart(userBId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    await addToCart(userBId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });

    const previewA = await previewOrder(userAId, { acknowledgeUnknownAllergens: true }, "mcp");
    await expect(
      placeOrder(userBId, { confirmationId: previewA.confirmationId }, "mcp"),
    ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
  }, 90_000);

  it("5 & 7. accepts valid confirmation ID once and rejects reuse", async () => {
    await clearCart(userAId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    const preview = await previewOrder(userAId, { acknowledgeUnknownAllergens: true }, "mcp");

    const order = await placeOrder(
      userAId,
      { confirmationId: preview.confirmationId },
      "mcp",
    );
    expect(order.status).toBe("confirmed");
    expect(order.totalPaise).toBe(preview.pricing.totalPaise);

    // Reusing the same confirmation ID fails
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    await expect(
      placeOrder(userAId, { confirmationId: preview.confirmationId }, "mcp"),
    ).rejects.toMatchObject({ code: "CONFIRMATION_ALREADY_USED" });
  }, 90_000);

  it("6. invalidates confirmation ID when cart is modified after preview", async () => {
    await clearCart(userAId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    const preview = await previewOrder(userAId, { acknowledgeUnknownAllergens: true }, "mcp");

    await addToCart(userAId, { dishId: safeDishBId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });

    await expect(
      placeOrder(userAId, { confirmationId: preview.confirmationId }, "mcp"),
    ).rejects.toMatchObject({ code: "CONFIRMATION_INVALIDATED" });
  }, 90_000);

  it("8. enforces atomic single-use under concurrent duplicate placement attempts", async () => {
    await clearCart(userAId);
    await addToCart(userAId, { dishId: safeDishAId, quantity: 1, replaceCartIfDifferentRestaurant: false, acknowledgeUnknownAllergens: false });
    const preview = await previewOrder(userAId, { acknowledgeUnknownAllergens: true }, "mcp");

    const [r1, r2] = await Promise.allSettled([
      placeOrder(userAId, { confirmationId: preview.confirmationId }, "mcp"),
      placeOrder(userAId, { confirmationId: preview.confirmationId }, "mcp"),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
    const rejected = [r1, r2].filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const confirmationRow = await prisma.orderConfirmation.findUnique({
      where: { tokenHash: sha256Hex(preview.confirmationId) },
      select: { id: true },
    });
    const orderCount = await prisma.order.count({
      where: { confirmationIdRef: confirmationRow!.id },
    });
    expect(orderCount).toBe(1);
  }, 90_000);
});
