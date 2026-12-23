import { describe, expect, it } from "vitest";
import {
  calculateOrderPricing,
  HIGH_VALUE_THRESHOLD_PAISE,
} from "@/lib/domain/pricing";
import {
  canCancelOrder,
  canTransitionOrderStatus,
  getNextDemoStatus,
} from "@/lib/domain/orders";
import {
  computeCartSnapshotHash,
  generateOrderNumber,
} from "@/server/services/order-snapshot";
import { confirmHighValueSchema } from "@/server/validation/cart-orders";

describe("integer-paise pricing & >₹2,000 threshold", () => {
  it("calculates exact subtotal, 5% GST, packaging, delivery, and total in paise", () => {
    const breakdown = calculateOrderPricing(
      [
        { unitPricePaise: 24_000, quantity: 2 },
        { unitPricePaise: 11_000, quantity: 1 },
      ],
      { packagingFeePaise: 2_000, deliveryFeePaise: 3_000 },
    );

    expect(breakdown.subtotalPaise).toBe(59_000);
    expect(breakdown.taxPaise).toBe(2_950);
    expect(breakdown.packagingFeePaise).toBe(2_000);
    expect(breakdown.deliveryFeePaise).toBe(3_000);
    expect(breakdown.totalPaise).toBe(66_950);
    expect(breakdown.requiresHighValueConfirmation).toBe(false);
  });

  it("enforces strictly > 200000 paise (₹2,000.00) high-value boundary", () => {
    expect(HIGH_VALUE_THRESHOLD_PAISE).toBe(200_000);

    // Exactly ₹2,000.00 (subtotal 200_000, fees 0, GST simulated 10_000 => test exact total via custom item)
    const exactBoundary = calculateOrderPricing(
      [{ unitPricePaise: 190_476, quantity: 1 }],
      { packagingFeePaise: 0, deliveryFeePaise: 0 },
    );
    // 190476 + round(190476 * 0.05) = 190476 + 9524 = 200000
    expect(exactBoundary.totalPaise).toBe(200_000);
    expect(exactBoundary.requiresHighValueConfirmation).toBe(false);

    const onePaiseOver = calculateOrderPricing(
      [{ unitPricePaise: 190_476, quantity: 1 }],
      { packagingFeePaise: 1, deliveryFeePaise: 0 },
    );
    expect(onePaiseOver.totalPaise).toBe(200_001);
    expect(onePaiseOver.requiresHighValueConfirmation).toBe(true);
  });

  it("returns zeroes for empty cart", () => {
    const empty = calculateOrderPricing([], {
      packagingFeePaise: 2_000,
      deliveryFeePaise: 3_000,
    });
    expect(empty.totalPaise).toBe(0);
    expect(empty.requiresHighValueConfirmation).toBe(false);
  });
});

describe("order lifecycle & canonical cart snapshot hash", () => {
  it("produces identical SHA-256 hash regardless of item order and detects any tampering", () => {
    const base = {
      userId: "user_1",
      restaurantId: "rest_1",
      subtotalPaise: 50_000,
      taxPaise: 2_500,
      packagingFeePaise: 2_000,
      deliveryFeePaise: 3_000,
      totalPaise: 57_500,
    };

    const h1 = computeCartSnapshotHash({
      ...base,
      items: [
        { dishId: "dish_b", quantity: 1, unitPricePaise: 20_000, notes: null },
        { dishId: "dish_a", quantity: 2, unitPricePaise: 15_000, notes: "less spicy" },
      ],
    });
    const h2 = computeCartSnapshotHash({
      ...base,
      items: [
        { dishId: "dish_a", quantity: 2, unitPricePaise: 15_000, notes: "less spicy" },
        { dishId: "dish_b", quantity: 1, unitPricePaise: 20_000, notes: "" },
      ],
    });
    expect(h1).toBe(h2);

    const tamperedPrice = computeCartSnapshotHash({
      ...base,
      items: [
        { dishId: "dish_a", quantity: 2, unitPricePaise: 15_001, notes: "less spicy" },
        { dishId: "dish_b", quantity: 1, unitPricePaise: 20_000, notes: null },
      ],
    });
    expect(tamperedPrice).not.toBe(h1);
  });

  it("enforces valid order status transitions and cancellation window", () => {
    expect(canTransitionOrderStatus("confirmed", "preparing")).toBe(true);
    expect(canTransitionOrderStatus("confirmed", "cancelled")).toBe(true);
    expect(canTransitionOrderStatus("preparing", "out_for_delivery")).toBe(true);
    expect(canTransitionOrderStatus("preparing", "cancelled")).toBe(true);
    expect(canTransitionOrderStatus("out_for_delivery", "cancelled")).toBe(false);
    expect(canTransitionOrderStatus("delivered", "cancelled")).toBe(false);
    expect(canTransitionOrderStatus("cancelled", "preparing")).toBe(false);

    expect(canCancelOrder("confirmed")).toBe(true);
    expect(canCancelOrder("preparing")).toBe(true);
    expect(canCancelOrder("out_for_delivery")).toBe(false);
    expect(canCancelOrder("delivered")).toBe(false);
    expect(canCancelOrder("cancelled")).toBe(false);

    expect(getNextDemoStatus("confirmed")).toBe("preparing");
    expect(getNextDemoStatus("preparing")).toBe("out_for_delivery");
    expect(getNextDemoStatus("out_for_delivery")).toBe("delivered");
    expect(getNextDemoStatus("delivered")).toBeNull();
    expect(getNextDemoStatus("cancelled")).toBeNull();
  });

  it("generates formatted order numbers and strictly validates confirmHighValueSchema", () => {
    expect(generateOrderNumber(new Date("2026-12-23T00:00:00Z"))).toMatch(
      /^TG-2026-[0-9A-F]{6}$/,
    );

    expect(
      confirmHighValueSchema.safeParse({
        confirmationId: "cnf_1234567890abcdef",
        acknowledgedTotalPaise: 215_000,
        confirmed: true,
      }).success,
    ).toBe(true);

    expect(
      confirmHighValueSchema.safeParse({
        confirmationId: "cnf_1234567890abcdef",
        acknowledgedTotalPaise: 215_000,
        confirmed: false,
      }).success,
    ).toBe(false);

    expect(
      confirmHighValueSchema.safeParse({
        confirmationId: "cnf_1234567890abcdef",
        acknowledgedTotalPaise: 2150.5,
        confirmed: true,
      }).success,
    ).toBe(false);
  });
});
