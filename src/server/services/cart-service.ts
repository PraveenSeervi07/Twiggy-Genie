import type { Prisma } from "@prisma/client";
import { INTERACTIVE_TX_OPTIONS, prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import {
  calculateOrderPricing,
  type OrderPricingBreakdown,
} from "@/lib/domain/pricing";
import {
  MAX_DISTINCT_CART_ITEMS,
  MAX_ITEM_QUANTITY,
  type AddToCartInput,
  type UpdateCartItemInput,
} from "@/server/validation/cart-orders";
import type { AuditChannel } from "./audit-service";
import { recordAuditEvent } from "./audit-service";
import { getUserPreferences } from "./preferences-service";
import {
  evaluateDishSafety,
  resolveEffectivePolicy,
  type DishSafetyEvaluation,
} from "./safety-policy";

export interface CartRestaurantDto {
  id: string;
  slug: string;
  name: string;
  city: string;
  locality: string;
  avgPrepMinutes: number;
  deliveryFeePaise: number;
  packagingFeePaise: number;
  isOpen: boolean;
}

export interface CartItemDto {
  id: string;
  dishId: string;
  slug: string;
  name: string;
  category: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  notes: string | null;
  dietaryType: string;
  allergenConfidence: string;
  allergens: Array<{ allergen: string; severity: string; source: string | null }>;
  isAvailable: boolean;
  safety: DishSafetyEvaluation;
}

export interface CartDto {
  id: string | null;
  restaurant: CartRestaurantDto | null;
  items: CartItemDto[];
  itemCount: number;
  pricing: OrderPricingBreakdown;
  unknownAllergenCount: number;
  hasUnsafeItems: boolean;
}

export async function invalidateActiveConfirmations(
  tx: Prisma.TransactionClient,
  userId: string,
  reason: string,
): Promise<number> {
  const result = await tx.orderConfirmation.updateMany({
    where: {
      userId,
      usedAt: null,
      invalidatedAt: null,
    },
    data: {
      invalidatedAt: new Date(),
      invalidationReason: reason,
    },
  });
  return result.count;
}

export async function getCart(userId: string): Promise<CartDto> {
  const [cart, prefs] = await Promise.all([
    prisma.cart.findUnique({
      where: { userId },
      include: {
        restaurant: true,
        items: {
          orderBy: { createdAt: "asc" },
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
    return {
      id: cart?.id ?? null,
      restaurant: null,
      items: [],
      itemCount: 0,
      pricing: calculateOrderPricing([], {
        packagingFeePaise: 0,
        deliveryFeePaise: 0,
      }),
      unknownAllergenCount: 0,
      hasUnsafeItems: false,
    };
  }

  const policy = resolveEffectivePolicy({
    dietaryPreference: prefs.dietaryPreference,
    excludeAllergens: prefs.allergenExclusions,
  });

  let itemCount = 0;
  let unknownAllergenCount = 0;
  let hasUnsafeItems = false;

  const items: CartItemDto[] = cart.items.map((item) => {
    const safety = evaluateDishSafety(item.dish, policy);
    if (safety.status === "needs_verification") {
      unknownAllergenCount += 1;
    }
    if (
      safety.status === "blocked_dietary" ||
      safety.status === "blocked_allergen" ||
      !item.dish.isAvailable
    ) {
      hasUnsafeItems = true;
    }
    itemCount += item.quantity;

    return {
      id: item.id,
      dishId: item.dishId,
      slug: item.dish.slug,
      name: item.dish.name,
      category: item.dish.category,
      unitPricePaise: item.dish.pricePaise,
      quantity: item.quantity,
      lineTotalPaise: item.dish.pricePaise * item.quantity,
      notes: item.notes,
      dietaryType: item.dish.dietaryType,
      allergenConfidence: item.dish.allergenConfidence,
      allergens: item.dish.allergens,
      isAvailable: item.dish.isAvailable,
      safety,
    };
  });

  const pricing = calculateOrderPricing(
    items.map((i) => ({
      unitPricePaise: i.unitPricePaise,
      quantity: i.quantity,
    })),
    {
      packagingFeePaise: cart.restaurant.packagingFeePaise,
      deliveryFeePaise: cart.restaurant.deliveryFeePaise,
    },
  );

  return {
    id: cart.id,
    restaurant: {
      id: cart.restaurant.id,
      slug: cart.restaurant.slug,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      locality: cart.restaurant.locality,
      avgPrepMinutes: cart.restaurant.avgPrepMinutes,
      deliveryFeePaise: cart.restaurant.deliveryFeePaise,
      packagingFeePaise: cart.restaurant.packagingFeePaise,
      isOpen: cart.restaurant.isOpen,
    },
    items,
    itemCount,
    pricing,
    unknownAllergenCount,
    hasUnsafeItems,
  };
}

export async function addToCart(
  userId: string,
  input: AddToCartInput,
  channel: AuditChannel = "web",
): Promise<CartDto> {
  const [dish, prefs] = await Promise.all([
    prisma.dish.findUnique({
      where: { id: input.dishId },
      include: {
        restaurant: true,
        allergens: {
          select: { allergen: true, severity: true, source: true },
        },
      },
    }),
    getUserPreferences(userId),
  ]);

  if (!dish) {
    throw new AppError("NOT_FOUND", 404, "Dish not found.");
  }

  if (!dish.restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      409,
      `${dish.restaurant.name} is currently closed.`,
    );
  }

  if (!dish.isAvailable) {
    throw new AppError(
      "DISH_UNAVAILABLE",
      409,
      `${dish.name} is currently unavailable.`,
    );
  }

  const policy = resolveEffectivePolicy({
    dietaryPreference: prefs.dietaryPreference,
    excludeAllergens: prefs.allergenExclusions,
  });
  const safety = evaluateDishSafety(dish, policy);

  if (safety.status === "blocked_dietary") {
    await recordAuditEvent({
      userId,
      channel,
      action: "policy.dietary_blocked",
      outcome: "deny",
      meta: { dishId: dish.id, dietaryPreference: policy.dietaryType },
    });
    throw new AppError(
      "DIETARY_POLICY_VIOLATION",
      422,
      safety.reasons[0] ?? "Dish violates your dietary preference.",
      { dishId: dish.id, reasons: safety.reasons },
    );
  }

  if (safety.status === "blocked_allergen") {
    await recordAuditEvent({
      userId,
      channel,
      action: "policy.allergen_blocked",
      outcome: "deny",
      meta: {
        dishId: dish.id,
        matchedAllergens: safety.matchedAllergens.join(","),
      },
    });
    throw new AppError(
      "ALLERGEN_POLICY_VIOLATION",
      422,
      safety.reasons[0] ?? "Dish contains an excluded allergen.",
      {
        dishId: dish.id,
        matchedAllergens: safety.matchedAllergens,
        reasons: safety.reasons,
      },
    );
  }

  if (
    safety.status === "needs_verification" &&
    !input.acknowledgeUnknownAllergens
  ) {
    throw new AppError(
      "UNKNOWN_ALLERGENS_UNACKNOWLEDGED",
      422,
      `${dish.name} has unknown allergen metadata. Acknowledge verification warning to add it.`,
      { dishId: dish.id },
    );
  }

  await prisma.$transaction(async (tx) => {
    let cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: { select: { id: true, dishId: true, quantity: true } },
      },
    });

    if (!cart) {
      cart = await tx.cart.create({
        data: { userId, restaurantId: dish.restaurantId },
        include: {
          items: { select: { id: true, dishId: true, quantity: true } },
        },
      });
    }

    let invalidationReason = "cart_updated";

    if (
      cart.restaurantId &&
      cart.restaurantId !== dish.restaurantId &&
      cart.items.length > 0
    ) {
      if (!input.replaceCartIfDifferentRestaurant) {
        throw new AppError(
          "RESTAURANT_CONFLICT",
          409,
          "Your cart contains dishes from another restaurant. Confirm replacing your cart to add this item.",
          {
            currentRestaurantId: cart.restaurantId,
            newRestaurantId: dish.restaurantId,
          },
        );
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: dish.restaurantId },
      });
      cart.items = [];
      invalidationReason = "restaurant_switched";
    } else if (cart.restaurantId !== dish.restaurantId) {
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: dish.restaurantId },
      });
    }

    const existing = cart.items.find((item) => item.dishId === dish.id);
    if (existing) {
      const nextQty = existing.quantity + input.quantity;
      if (nextQty > MAX_ITEM_QUANTITY) {
        throw new AppError(
          "VALIDATION_ERROR",
          400,
          `Quantity cannot exceed ${MAX_ITEM_QUANTITY} for a single dish.`,
        );
      }
      await tx.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: nextQty,
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
      });
    } else {
      if (cart.items.length >= MAX_DISTINCT_CART_ITEMS) {
        throw new AppError(
          "CART_LIMIT_EXCEEDED",
          409,
          `Cart cannot contain more than ${MAX_DISTINCT_CART_ITEMS} distinct dishes.`,
        );
      }
      await tx.cartItem.create({
        data: {
          cartId: cart.id,
          dishId: dish.id,
          quantity: input.quantity,
          notes: input.notes ?? null,
        },
      });
    }

    await invalidateActiveConfirmations(tx, userId, invalidationReason);
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel,
    action: "cart.item_added",
    outcome: "allow",
    meta: { dishId: dish.id, quantity: input.quantity },
  });

  return getCart(userId);
}

export async function updateCartItem(
  userId: string,
  itemId: string,
  input: UpdateCartItemInput,
  channel: AuditChannel = "web",
): Promise<CartDto> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: { userId },
      },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Cart item not found.");
    }

    await tx.cartItem.update({
      where: { id: existing.id },
      data: {
        ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });

    await invalidateActiveConfirmations(tx, userId, "cart_updated");
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel,
    action: "cart.item_updated",
    outcome: "allow",
    meta: { itemId },
  });

  return getCart(userId);
}

export async function removeCartItem(
  userId: string,
  itemId: string,
  channel: AuditChannel = "web",
): Promise<CartDto> {
  await prisma.$transaction(async (tx) => {
    const deleted = await tx.cartItem.deleteMany({
      where: {
        id: itemId,
        cart: { userId },
      },
    });

    if (deleted.count === 0) {
      throw new AppError("NOT_FOUND", 404, "Cart item not found.");
    }

    const cart = await tx.cart.findUnique({
      where: { userId },
      select: {
        id: true,
        _count: { select: { items: true } },
      },
    });

    if (cart && cart._count.items === 0) {
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null },
      });
    }

    await invalidateActiveConfirmations(tx, userId, "cart_updated");
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel,
    action: "cart.item_removed",
    outcome: "allow",
    meta: { itemId },
  });

  return getCart(userId);
}

export async function clearCart(
  userId: string,
  channel: AuditChannel = "web",
): Promise<CartDto> {
  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (cart) {
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null },
      });
    }

    await invalidateActiveConfirmations(tx, userId, "cart_cleared");
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId,
    channel,
    action: "cart.cleared",
    outcome: "allow",
  });

  return getCart(userId);
}
