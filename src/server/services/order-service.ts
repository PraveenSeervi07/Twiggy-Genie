import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { INTERACTIVE_TX_OPTIONS, prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { generateOpaqueToken, sha256Hex } from "@/server/auth/tokens";
import {
  CANCELLABLE_STATUSES,
  getNextDemoStatus,
  type OrderStatus,
} from "@/lib/domain/orders";
import {
  computeCartSnapshotHash,
  generateOrderNumber,
} from "./order-snapshot";
import {
  calculateOrderPricing,
  type OrderPricingBreakdown,
} from "@/lib/domain/pricing";
import type {
  CancelOrderInput,
  ConfirmHighValueInput,
  PlaceOrderInput,
  PreviewOrderInput,
} from "@/server/validation/cart-orders";
import type { AuditChannel } from "./audit-service";
import { recordAuditEvent } from "./audit-service";
import { getCart, invalidateActiveConfirmations } from "./cart-service";
import { learnFromOrderIfConsented } from "./food-memory-service";
import { getUserPreferences } from "./preferences-service";
import { evaluateDishSafety, resolveEffectivePolicy } from "./safety-policy";

export const CONFIRMATION_TTL_MS = 10 * 60 * 1000; // 10 minutes

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, "hex");
  const bBuf = Buffer.from(bHex, "hex");
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) {
    return false;
  }
  return timingSafeEqual(aBuf, bBuf);
}

export interface OrderPreviewDto {
  confirmationId: string;
  expiresAt: string;
  requiresHighValueConfirmation: boolean;
  highValueThresholdPaise: number;
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
    avgPrepMinutes: number;
  };
  items: Array<{
    dishId: string;
    name: string;
    dietaryType: string;
    unitPricePaise: number;
    quantity: number;
    lineTotalPaise: number;
    notes: string | null;
    allergenConfidence: string;
  }>;
  pricing: OrderPricingBreakdown;
  safetySummary: {
    dietaryPreference: string;
    excludeAllergens: string[];
    unknownAllergenCount: number;
    unknownAllergensAcknowledged: boolean;
  };
}

export interface HighValueConfirmationDto {
  highValueConfirmationToken: string;
  expiresAt: string;
  totalPaise: number;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
  };
  subtotalPaise: number;
  taxPaise: number;
  packagingFeePaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  currency: string;
  estimatedMinutes: number;
  highValueVerified: boolean;
  cancelReason: string | null;
  cancelledAt: string | null;
  placedAt: string;
  items: Array<{
    id: string;
    dishId: string;
    dishName: string;
    dietaryType: string;
    unitPricePaise: number;
    quantity: number;
    notes: string | null;
  }>;
  statusEvents: Array<{
    id: string;
    status: string;
    note: string | null;
    createdAt: string;
  }>;
}

function mapOrderRecord(
  order: Prisma.OrderGetPayload<{
    include: {
      restaurant: {
        select: {
          id: true;
          slug: true;
          name: true;
          city: true;
          locality: true;
        };
      };
      items: true;
      statusEvents: { orderBy: { createdAt: "asc" } };
    };
  }>,
): OrderDto {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status as OrderStatus,
    restaurant: order.restaurant,
    subtotalPaise: order.subtotalPaise,
    taxPaise: order.taxPaise,
    packagingFeePaise: order.packagingFeePaise,
    deliveryFeePaise: order.deliveryFeePaise,
    totalPaise: order.totalPaise,
    currency: order.currency,
    estimatedMinutes: order.estimatedMinutes,
    highValueVerified: order.highValueVerified,
    cancelReason: order.cancelReason,
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    placedAt: order.placedAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      dishId: item.dishId,
      dishName: item.dishNameSnapshot,
      dietaryType: item.dietaryTypeSnapshot,
      unitPricePaise: item.unitPricePaise,
      quantity: item.quantity,
      notes: item.notes,
    })),
    statusEvents: order.statusEvents.map((ev) => ({
      id: ev.id,
      status: ev.status,
      note: ev.note,
      createdAt: ev.createdAt.toISOString(),
    })),
  };
}

export async function previewOrder(
  userId: string,
  input: PreviewOrderInput,
  channel: AuditChannel = "web",
): Promise<OrderPreviewDto> {
  const [cart, prefs] = await Promise.all([
    getCart(userId),
    getUserPreferences(userId),
  ]);

  if (!cart.restaurant || cart.items.length === 0) {
    throw new AppError("EMPTY_CART", 409, "Your cart is empty.");
  }

  if (!cart.restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      409,
      `${cart.restaurant.name} is currently closed.`,
    );
  }

  for (const item of cart.items) {
    if (!item.isAvailable) {
      throw new AppError(
        "DISH_UNAVAILABLE",
        409,
        `${item.name} is no longer available.`,
      );
    }
    if (item.safety.status === "blocked_dietary") {
      throw new AppError(
        "DIETARY_POLICY_VIOLATION",
        422,
        item.safety.reasons[0] ?? `${item.name} violates your dietary profile.`,
      );
    }
    if (item.safety.status === "blocked_allergen") {
      throw new AppError(
        "ALLERGEN_POLICY_VIOLATION",
        422,
        item.safety.reasons[0] ?? `${item.name} contains an excluded allergen.`,
      );
    }
  }

  if (cart.unknownAllergenCount > 0 && !input.acknowledgeUnknownAllergens) {
    throw new AppError(
      "UNKNOWN_ALLERGENS_UNACKNOWLEDGED",
      422,
      "Your cart contains dish(es) with unknown allergen metadata. Please acknowledge before previewing.",
    );
  }

  const cartSnapshotHash = computeCartSnapshotHash({
    userId,
    restaurantId: cart.restaurant.id,
    subtotalPaise: cart.pricing.subtotalPaise,
    taxPaise: cart.pricing.taxPaise,
    packagingFeePaise: cart.pricing.packagingFeePaise,
    deliveryFeePaise: cart.pricing.deliveryFeePaise,
    totalPaise: cart.pricing.totalPaise,
    items: cart.items.map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      notes: item.notes,
    })),
  });

  const safetySummary = {
    dietaryPreference: prefs.dietaryPreference,
    excludeAllergens: prefs.allergenExclusions,
    unknownAllergenCount: cart.unknownAllergenCount,
    unknownAllergensAcknowledged:
      cart.unknownAllergenCount === 0 || input.acknowledgeUnknownAllergens,
  };

  const confirmationId = `cnf_${generateOpaqueToken(24)}`;
  const tokenHash = sha256Hex(confirmationId);
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await invalidateActiveConfirmations(tx, userId, "superseded_by_new_preview");
    await tx.orderConfirmation.create({
      data: {
        userId,
        tokenHash,
        cartSnapshotHash,
        restaurantId: cart.restaurant!.id,
        subtotalPaise: cart.pricing.subtotalPaise,
        taxPaise: cart.pricing.taxPaise,
        packagingFeePaise: cart.pricing.packagingFeePaise,
        deliveryFeePaise: cart.pricing.deliveryFeePaise,
        totalPaise: cart.pricing.totalPaise,
        requiresHighValueConfirm: cart.pricing.requiresHighValueConfirmation,
        safetySummaryJson: JSON.stringify(safetySummary),
        expiresAt,
      },
    });
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel,
    action: "order.previewed",
    outcome: "allow",
    meta: {
      restaurantId: cart.restaurant.id,
      totalPaise: cart.pricing.totalPaise,
      requiresHighValueConfirm: cart.pricing.requiresHighValueConfirmation,
    },
  });

  return {
    confirmationId,
    expiresAt: expiresAt.toISOString(),
    requiresHighValueConfirmation: cart.pricing.requiresHighValueConfirmation,
    highValueThresholdPaise: cart.pricing.highValueThresholdPaise,
    restaurant: {
      id: cart.restaurant.id,
      slug: cart.restaurant.slug,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      locality: cart.restaurant.locality,
      avgPrepMinutes: cart.restaurant.avgPrepMinutes,
    },
    items: cart.items.map((item) => ({
      dishId: item.dishId,
      name: item.name,
      dietaryType: item.dietaryType,
      unitPricePaise: item.unitPricePaise,
      quantity: item.quantity,
      lineTotalPaise: item.lineTotalPaise,
      notes: item.notes,
      allergenConfidence: item.allergenConfidence,
    })),
    pricing: cart.pricing,
    safetySummary,
  };
}

export async function confirmHighValueOrder(
  userId: string,
  input: ConfirmHighValueInput,
  channel: AuditChannel = "web",
): Promise<HighValueConfirmationDto> {
  const tokenHash = sha256Hex(input.confirmationId);
  const now = new Date();

  const confirmation = await prisma.orderConfirmation.findFirst({
    where: {
      tokenHash,
      userId,
    },
  });

  if (!confirmation || !timingSafeHexEqual(confirmation.tokenHash, tokenHash)) {
    throw new AppError("CONFIRMATION_INVALID", 404, "Confirmation not found.");
  }

  if (confirmation.usedAt !== null) {
    throw new AppError(
      "CONFIRMATION_ALREADY_USED",
      409,
      "This order confirmation has already been used.",
    );
  }

  if (confirmation.invalidatedAt !== null) {
    throw new AppError(
      "CONFIRMATION_INVALIDATED",
      409,
      "This order confirmation was invalidated because your cart or preview changed.",
    );
  }

  if (confirmation.expiresAt <= now) {
    throw new AppError(
      "CONFIRMATION_EXPIRED",
      409,
      "Order preview expired. Please generate a new preview.",
    );
  }

  if (!confirmation.requiresHighValueConfirm) {
    throw new AppError(
      "CONFLICT",
      409,
      "This order does not require high-value step-up confirmation.",
    );
  }

  if (confirmation.highValueTokenHash !== null) {
    throw new AppError(
      "HIGH_VALUE_ALREADY_CONFIRMED",
      409,
      "High-value step-up confirmation has already been issued for this preview.",
    );
  }

  if (input.acknowledgedTotalPaise !== confirmation.totalPaise) {
    await recordAuditEvent({
      userId,
      channel,
      action: "order.high_value_mismatch",
      outcome: "deny",
      meta: {
        expectedPaise: confirmation.totalPaise,
        acknowledgedPaise: input.acknowledgedTotalPaise,
      },
    });
    throw new AppError(
      "HIGH_VALUE_AMOUNT_MISMATCH",
      409,
      "Acknowledged amount does not match the current order total.",
    );
  }

  const highValueConfirmationToken = `hv_${generateOpaqueToken(24)}`;
  const highValueTokenHash = sha256Hex(highValueConfirmationToken);

  const updated = await prisma.orderConfirmation.updateMany({
    where: {
      id: confirmation.id,
      userId,
      usedAt: null,
      invalidatedAt: null,
      highValueTokenHash: null,
      expiresAt: { gt: now },
    },
    data: {
      highValueTokenHash,
      highValueConfirmedAt: now,
    },
  });

  if (updated.count !== 1) {
    throw new AppError(
      "HIGH_VALUE_ALREADY_CONFIRMED",
      409,
      "Unable to issue high-value confirmation; preview state changed.",
    );
  }

  await recordAuditEvent({
    userId,
    channel,
    action: "order.high_value_confirmed",
    outcome: "allow",
    meta: { totalPaise: confirmation.totalPaise },
  });

  return {
    highValueConfirmationToken,
    expiresAt: confirmation.expiresAt.toISOString(),
    totalPaise: confirmation.totalPaise,
  };
}

export async function placeOrder(
  userId: string,
  input: PlaceOrderInput,
  channel: AuditChannel = "web",
): Promise<OrderDto> {
  if (!input.confirmationId || input.confirmationId.trim().length === 0) {
    throw new AppError(
      "CONFIRMATION_REQUIRED",
      409,
      "A valid confirmationId from order preview is required.",
    );
  }

  const suppliedHash = sha256Hex(input.confirmationId);
  const now = new Date();

  let createdOrder: OrderDto;

  try {
    createdOrder = await prisma.$transaction(async (tx) => {
      const confirmation = await tx.orderConfirmation.findFirst({
        where: {
          tokenHash: suppliedHash,
          userId,
        },
      });

      if (
        !confirmation ||
        !timingSafeHexEqual(confirmation.tokenHash, suppliedHash)
      ) {
        throw new AppError(
          "CONFIRMATION_INVALID",
          409,
          "Invalid confirmation ID.",
        );
      }

      if (confirmation.usedAt !== null) {
        throw new AppError(
          "CONFIRMATION_ALREADY_USED",
          409,
          "This confirmation ID has already been used.",
        );
      }

      if (confirmation.invalidatedAt !== null) {
        throw new AppError(
          "CONFIRMATION_INVALIDATED",
          409,
          "Order preview was invalidated after cart changes. Generate a new preview.",
        );
      }

      if (confirmation.expiresAt <= now) {
        throw new AppError(
          "CONFIRMATION_EXPIRED",
          409,
          "Order confirmation expired. Generate a new preview.",
        );
      }

      const [cart, prefs] = await Promise.all([
        tx.cart.findUnique({
          where: { userId },
          include: {
            restaurant: true,
            items: {
              include: {
                dish: {
                  include: {
                    allergens: {
                      select: { allergen: true, severity: true, source: true },
                    },
                  },
                },
              },
            },
          },
        }),
        getUserPreferences(userId),
      ]);

      if (!cart || !cart.restaurant || cart.items.length === 0) {
        throw new AppError("EMPTY_CART", 409, "Your cart is empty.");
      }

      if (cart.restaurant.id !== confirmation.restaurantId) {
        throw new AppError(
          "CART_MODIFIED_AFTER_PREVIEW",
          409,
          "Your cart restaurant changed after preview. Generate a new preview.",
        );
      }

      if (!cart.restaurant.isOpen) {
        throw new AppError(
          "RESTAURANT_CLOSED",
          409,
          `${cart.restaurant.name} is currently closed.`,
        );
      }

      const policy = resolveEffectivePolicy({
        dietaryPreference: prefs.dietaryPreference,
        excludeAllergens: prefs.allergenExclusions,
      });

      let parsedSafety: { unknownAllergensAcknowledged?: boolean } = {};
      try {
        parsedSafety = JSON.parse(confirmation.safetySummaryJson) as {
          unknownAllergensAcknowledged?: boolean;
        };
      } catch {
        parsedSafety = {};
      }

      for (const item of cart.items) {
        if (!item.dish.isAvailable) {
          throw new AppError(
            "DISH_UNAVAILABLE",
            409,
            `${item.dish.name} is no longer available.`,
          );
        }
        const safety = evaluateDishSafety(item.dish, policy);
        if (safety.status === "blocked_dietary") {
          throw new AppError(
            "DIETARY_POLICY_VIOLATION",
            422,
            safety.reasons[0] ??
              `${item.dish.name} violates your current dietary preference.`,
          );
        }
        if (safety.status === "blocked_allergen") {
          throw new AppError(
            "ALLERGEN_POLICY_VIOLATION",
            422,
            safety.reasons[0] ??
              `${item.dish.name} contains an excluded allergen.`,
          );
        }
        if (
          safety.status === "needs_verification" &&
          parsedSafety.unknownAllergensAcknowledged !== true
        ) {
          throw new AppError(
            "UNKNOWN_ALLERGENS_UNACKNOWLEDGED",
            422,
            `${item.dish.name} requires unknown allergen acknowledgement.`,
          );
        }
      }

      const livePricing = calculateOrderPricing(
        cart.items.map((item) => ({
          unitPricePaise: item.dish.pricePaise,
          quantity: item.quantity,
        })),
        {
          packagingFeePaise: cart.restaurant.packagingFeePaise,
          deliveryFeePaise: cart.restaurant.deliveryFeePaise,
        },
      );

      const liveSnapshotHash = computeCartSnapshotHash({
        userId,
        restaurantId: cart.restaurant.id,
        subtotalPaise: livePricing.subtotalPaise,
        taxPaise: livePricing.taxPaise,
        packagingFeePaise: livePricing.packagingFeePaise,
        deliveryFeePaise: livePricing.deliveryFeePaise,
        totalPaise: livePricing.totalPaise,
        items: cart.items.map((item) => ({
          dishId: item.dishId,
          quantity: item.quantity,
          unitPricePaise: item.dish.pricePaise,
          notes: item.notes,
        })),
      });

      if (liveSnapshotHash !== confirmation.cartSnapshotHash) {
        throw new AppError(
          "CART_MODIFIED_AFTER_PREVIEW",
          409,
          "Cart items or prices changed after preview. Generate a new preview.",
        );
      }

      if (confirmation.requiresHighValueConfirm) {
        if (!input.highValueConfirmationToken) {
          throw new AppError(
            "HIGH_VALUE_CONFIRMATION_REQUIRED",
            409,
            "Orders above ₹2,000 require explicit high-value step-up confirmation.",
            { totalPaise: confirmation.totalPaise },
          );
        }
        if (!confirmation.highValueTokenHash) {
          throw new AppError(
            "HIGH_VALUE_CONFIRMATION_REQUIRED",
            409,
            "High-value step-up confirmation has not been completed yet.",
            { totalPaise: confirmation.totalPaise },
          );
        }

        const hvSuppliedHash = sha256Hex(input.highValueConfirmationToken);
        if (!timingSafeHexEqual(confirmation.highValueTokenHash, hvSuppliedHash)) {
          throw new AppError(
            "HIGH_VALUE_TOKEN_INVALID",
            409,
            "Invalid high-value step-up confirmation token.",
          );
        }
      }

      // Atomic single-use claim inside transaction
      const claim = await tx.orderConfirmation.updateMany({
        where: {
          id: confirmation.id,
          userId,
          usedAt: null,
          invalidatedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claim.count !== 1) {
        throw new AppError(
          "CONFIRMATION_ALREADY_USED",
          409,
          "This confirmation ID has already been consumed.",
        );
      }

      const orderNumber = generateOrderNumber(now);
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          restaurantId: cart.restaurant.id,
          confirmationIdRef: confirmation.id,
          status: "confirmed",
          subtotalPaise: livePricing.subtotalPaise,
          taxPaise: livePricing.taxPaise,
          packagingFeePaise: livePricing.packagingFeePaise,
          deliveryFeePaise: livePricing.deliveryFeePaise,
          totalPaise: livePricing.totalPaise,
          estimatedMinutes: cart.restaurant.avgPrepMinutes + 12,
          highValueVerified: confirmation.requiresHighValueConfirm,
          items: {
            create: cart.items.map((item) => ({
              dishId: item.dishId,
              dishNameSnapshot: item.dish.name,
              dietaryTypeSnapshot: item.dish.dietaryType,
              unitPricePaise: item.dish.pricePaise,
              quantity: item.quantity,
              notes: item.notes,
            })),
          },
          statusEvents: {
            create: {
              status: "confirmed",
              note: confirmation.requiresHighValueConfirm
                ? "Order confirmed with >₹2,000 step-up verification."
                : "Order confirmed.",
            },
          },
        },
        include: {
          restaurant: {
            select: {
              id: true,
              slug: true,
              name: true,
              city: true,
              locality: true,
            },
          },
          items: true,
          statusEvents: { orderBy: { createdAt: "asc" } },
        },
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null },
      });

      return mapOrderRecord(order);
    }, INTERACTIVE_TX_OPTIONS);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(
        "CONFIRMATION_ALREADY_USED",
        409,
        "This confirmation ID has already been used.",
      );
    }
    throw error;
  }

  await recordAuditEvent({
    userId,
    channel,
    action: "order.placed",
    outcome: "allow",
    meta: {
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      totalPaise: createdOrder.totalPaise,
      highValueVerified: createdOrder.highValueVerified,
    },
  });

  await learnFromOrderIfConsented({
    userId,
    restaurantName: createdOrder.restaurant.name,
    dishNames: createdOrder.items.map((item) => item.dishName),
  }).catch(() => {});

  return createdOrder;
}

export async function listOrders(userId: string): Promise<OrderDto[]> {
  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { placedAt: "desc" },
    include: {
      restaurant: {
        select: {
          id: true,
          slug: true,
          name: true,
          city: true,
          locality: true,
        },
      },
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
    },
  });

  return orders.map(mapOrderRecord);
}

export async function getOrderById(
  userId: string,
  idOrNumber: string,
): Promise<OrderDto> {
  const order = await prisma.order.findFirst({
    where: {
      userId,
      OR: [{ id: idOrNumber }, { orderNumber: idOrNumber }],
    },
    include: {
      restaurant: {
        select: {
          id: true,
          slug: true,
          name: true,
          city: true,
          locality: true,
        },
      },
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!order) {
    throw new AppError("NOT_FOUND", 404, "Order not found.");
  }

  return mapOrderRecord(order);
}

export async function cancelOrder(
  userId: string,
  idOrNumber: string,
  input: CancelOrderInput,
  channel: AuditChannel = "web",
): Promise<OrderDto> {
  const now = new Date();
  const reason = input.reason?.trim() || "Cancelled by user.";

  const updatedOrderId = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findFirst({
      where: {
        userId,
        OR: [{ id: idOrNumber }, { orderNumber: idOrNumber }],
      },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Order not found.");
    }

    if (!CANCELLABLE_STATUSES.includes(existing.status as OrderStatus)) {
      throw new AppError(
        "ORDER_NOT_CANCELLABLE",
        409,
        `Order cannot be cancelled once status is ${existing.status}.`,
      );
    }

    const updated = await tx.order.updateMany({
      where: {
        id: existing.id,
        userId,
        status: { in: [...CANCELLABLE_STATUSES] },
      },
      data: {
        status: "cancelled",
        cancelReason: reason,
        cancelledAt: now,
      },
    });

    if (updated.count !== 1) {
      throw new AppError(
        "ORDER_NOT_CANCELLABLE",
        409,
        "Order status changed and is no longer cancellable.",
      );
    }

    await tx.orderStatusEvent.create({
      data: {
        orderId: existing.id,
        status: "cancelled",
        note: reason,
      },
    });

    return existing.id;
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel,
    action: "order.cancelled",
    outcome: "allow",
    meta: { orderId: updatedOrderId },
  });

  return getOrderById(userId, updatedOrderId);
}

export async function advanceOrderStatusDemo(
  userId: string,
  idOrNumber: string,
): Promise<OrderDto> {
  const updatedOrderId = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findFirst({
      where: {
        userId,
        OR: [{ id: idOrNumber }, { orderNumber: idOrNumber }],
      },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Order not found.");
    }

    const nextStatus = getNextDemoStatus(existing.status);
    if (!nextStatus) {
      throw new AppError(
        "INVALID_STATUS_TRANSITION",
        409,
        `Order is already in terminal status ${existing.status}.`,
      );
    }

    const updated = await tx.order.updateMany({
      where: {
        id: existing.id,
        userId,
        status: existing.status,
      },
      data: { status: nextStatus },
    });

    if (updated.count !== 1) {
      throw new AppError(
        "INVALID_STATUS_TRANSITION",
        409,
        "Concurrent status update detected.",
      );
    }

    await tx.orderStatusEvent.create({
      data: {
        orderId: existing.id,
        status: nextStatus,
        note: "Simulated progression (demo control).",
      },
    });

    return existing.id;
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel: "web",
    action: "order.demo_advanced",
    outcome: "allow",
    meta: { orderId: updatedOrderId },
  });

  return getOrderById(userId, updatedOrderId);
}
