import { z } from "zod";
import { INTERACTIVE_TX_OPTIONS, prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { generateOpaqueToken, sha256Hex } from "@/server/auth/tokens";
import { calculateOrderPricing, type OrderPricingBreakdown } from "@/lib/domain/pricing";
import type { Allergen, DietaryType } from "@/lib/domain/catalog";
import { recordAuditEvent } from "@/server/services/audit-service";
import { CONFIRMATION_TTL_MS, type OrderDto } from "@/server/services/order-service";
import { computeCartSnapshotHash, generateOrderNumber } from "@/server/services/order-snapshot";
import {
  evaluateDishSafety,
  getAllowedDietaryTypes,
  getStrictestDietary,
  isDietaryType,
  type SafetyPolicy,
} from "@/server/services/safety-policy";
import { sanitizeUntrustedText } from "@/server/ai/prompt-safety";

export const createGroupOrderSchema = z
  .object({
    title: z.string().trim().min(2).max(80),
    ttlHours: z.number().int().min(1).max(72).default(24),
  })
  .strict();

export const joinGroupOrderSchema = z
  .object({
    inviteToken: z.string().trim().min(10).max(200),
  })
  .strict();

export const upsertGroupItemSchema = z
  .object({
    dishId: z.string().trim().min(1).max(128),
    quantity: z.number().int().min(1).max(20).default(1),
    notes: z.string().trim().max(200).nullable().optional(),
    acknowledgeUnknownAllergens: z.boolean().default(false),
  })
  .strict();

export const placeGroupOrderSchema = z
  .object({
    confirmationId: z.string().trim().min(1).max(200),
    highValueConfirmationToken: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export interface GroupMemberContribution {
  userId: string;
  name: string;
  role: "host" | "member";
  dietaryPreference: DietaryType;
  allergenExclusions: Allergen[];
  items: Array<{
    id: string;
    dishId: string;
    dishName: string;
    dietaryType: string;
    allergenConfidence: string;
    unitPricePaise: number;
    quantity: number;
    lineTotalPaise: number;
    notes: string | null;
  }>;
  memberSubtotalPaise: number;
}

export interface GroupOrderDetailDto {
  id: string;
  title: string;
  status: "open" | "submitted" | "cancelled";
  isHost: boolean;
  inviteActive: boolean;
  inviteExpiresAt: string;
  restaurant: {
    id: string;
    slug: string;
    name: string;
    city: string;
    locality: string;
    isOpen: boolean;
    avgPrepMinutes: number;
    deliveryFeePaise: number;
    packagingFeePaise: number;
  } | null;
  collectivePolicy: SafetyPolicy;
  members: GroupMemberContribution[];
  pricing: OrderPricingBreakdown;
  unknownAllergenCount: number;
  orderId: string | null;
  createdAt: string;
}

export interface GroupPreviewDto {
  groupId: string;
  confirmationId: string;
  expiresAt: string;
  requiresHighValueConfirmation: boolean;
  highValueThresholdPaise: number;
  pricing: OrderPricingBreakdown;
  collectivePolicy: SafetyPolicy;
  unknownAllergenCount: number;
}

/**
 * Pure helper: computes the strictest dietary level across all active group
 * members AND the union of every participant's excluded allergens.
 */
export function resolveGroupSafetyPolicy(
  members: ReadonlyArray<{
    dietaryPreference: string;
    excludeAllergens: readonly string[];
  }>,
): SafetyPolicy {
  if (members.length === 0) {
    return {
      dietaryType: "non_veg",
      allowedDietaryTypes: getAllowedDietaryTypes("non_veg"),
      excludeAllergens: [],
    };
  }

  let strictest: DietaryType = "non_veg";
  const allergens = new Set<Allergen>();

  for (const m of members) {
    const dt: DietaryType = isDietaryType(m.dietaryPreference)
      ? m.dietaryPreference
      : "non_veg";
    strictest = getStrictestDietary(strictest, dt);
    for (const a of m.excludeAllergens) {
      allergens.add(a as Allergen);
    }
  }

  return {
    dietaryType: strictest,
    allowedDietaryTypes: getAllowedDietaryTypes(strictest),
    excludeAllergens: Array.from(allergens).sort(),
  };
}

async function loadGroupOrThrow(groupId: string) {
  const group = await prisma.groupOrder.findUnique({
    where: { id: groupId },
    include: {
      restaurant: true,
      members: {
        where: { revokedAt: null },
        orderBy: { joinedAt: "asc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              dietaryPreference: true,
              allergenExclusions: { select: { allergen: true } },
            },
          },
        },
      },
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
  });

  if (!group) {
    throw new AppError("NOT_FOUND", 404, "Group order not found.");
  }
  return group;
}

function formatGroupDetail(
  group: NonNullable<Awaited<ReturnType<typeof loadGroupOrThrow>>>,
  viewerUserId: string,
): GroupOrderDetailDto {
  const collectivePolicy = resolveGroupSafetyPolicy(
    group.members.map((m) => ({
      dietaryPreference: m.user.dietaryPreference,
      excludeAllergens: m.user.allergenExclusions.map((a) => a.allergen),
    })),
  );

  let unknownAllergenCount = 0;
  for (const item of group.items) {
    if (item.dish.allergenConfidence === "unknown") {
      unknownAllergenCount += 1;
    }
  }

  const itemsByMember = new Map<string, GroupMemberContribution["items"]>();
  for (const item of group.items) {
    const list = itemsByMember.get(item.memberUserId) ?? [];
    list.push({
      id: item.id,
      dishId: item.dishId,
      dishName: item.dish.name,
      dietaryType: item.dish.dietaryType,
      allergenConfidence: item.dish.allergenConfidence,
      unitPricePaise: item.dish.pricePaise,
      quantity: item.quantity,
      lineTotalPaise: item.dish.pricePaise * item.quantity,
      notes: item.notes,
    });
    itemsByMember.set(item.memberUserId, list);
  }

  const members: GroupMemberContribution[] = group.members.map((m) => {
    const memberItems = itemsByMember.get(m.userId) ?? [];
    return {
      userId: m.userId,
      name: m.user.name,
      role: m.role === "host" ? "host" : "member",
      dietaryPreference: isDietaryType(m.user.dietaryPreference)
        ? m.user.dietaryPreference
        : "non_veg",
      allergenExclusions: m.user.allergenExclusions.map((a) => a.allergen as Allergen),
      items: memberItems,
      memberSubtotalPaise: memberItems.reduce((s, it) => s + it.lineTotalPaise, 0),
    };
  });

  const pricing = calculateOrderPricing(
    group.items.map((it) => ({
      unitPricePaise: it.dish.pricePaise,
      quantity: it.quantity,
    })),
    {
      packagingFeePaise: group.restaurant?.packagingFeePaise ?? 0,
      deliveryFeePaise: group.restaurant?.deliveryFeePaise ?? 0,
    },
  );

  const now = Date.now();
  return {
    id: group.id,
    title: group.title,
    status: group.status as GroupOrderDetailDto["status"],
    isHost: group.hostUserId === viewerUserId,
    inviteActive:
      group.inviteRevokedAt === null &&
      group.inviteExpiresAt.getTime() > now &&
      group.status === "open",
    inviteExpiresAt: group.inviteExpiresAt.toISOString(),
    restaurant: group.restaurant
      ? {
          id: group.restaurant.id,
          slug: group.restaurant.slug,
          name: group.restaurant.name,
          city: group.restaurant.city,
          locality: group.restaurant.locality,
          isOpen: group.restaurant.isOpen,
          avgPrepMinutes: group.restaurant.avgPrepMinutes,
          deliveryFeePaise: group.restaurant.deliveryFeePaise,
          packagingFeePaise: group.restaurant.packagingFeePaise,
        }
      : null,
    collectivePolicy,
    members,
    pricing,
    unknownAllergenCount,
    orderId: group.orderId,
    createdAt: group.createdAt.toISOString(),
  };
}

export async function createGroupOrder(
  hostUserId: string,
  input: z.infer<typeof createGroupOrderSchema>,
): Promise<{ group: GroupOrderDetailDto; inviteToken: string }> {
  const inviteToken = `grp_${generateOpaqueToken(24)}`;
  const inviteTokenHash = sha256Hex(inviteToken);
  const inviteExpiresAt = new Date(Date.now() + input.ttlHours * 60 * 60 * 1000);
  const cleanTitle = sanitizeUntrustedText(input.title, 80) || "Group Table";

  const createdId = await prisma.$transaction(async (tx) => {
    const group = await tx.groupOrder.create({
      data: {
        title: cleanTitle,
        hostUserId,
        inviteTokenHash,
        inviteExpiresAt,
        members: {
          create: {
            userId: hostUserId,
            role: "host",
          },
        },
      },
      select: { id: true },
    });
    return group.id;
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId: hostUserId,
    channel: "web",
    action: "group.created",
    outcome: "allow",
    meta: { groupId: createdId },
  });

  const detail = await getGroupOrderForMember(hostUserId, createdId);
  return { group: detail, inviteToken };
}

export async function listUserGroupOrders(
  userId: string,
): Promise<GroupOrderDetailDto[]> {
  const memberships = await prisma.groupOrderMember.findMany({
    where: { userId, revokedAt: null },
    select: { groupOrderId: true },
    orderBy: { joinedAt: "desc" },
    take: 20,
  });

  const details: GroupOrderDetailDto[] = [];
  for (const m of memberships) {
    const loaded = await loadGroupOrThrow(m.groupOrderId);
    details.push(formatGroupDetail(loaded, userId));
  }
  return details;
}

export async function getGroupOrderForMember(
  userId: string,
  groupId: string,
): Promise<GroupOrderDetailDto> {
  const loaded = await loadGroupOrThrow(groupId);
  const isMember = loaded.members.some((m) => m.userId === userId);
  if (!isMember) {
    throw new AppError("NOT_FOUND", 404, "Group order not found.");
  }
  return formatGroupDetail(loaded, userId);
}

export async function joinGroupOrderByInvite(
  userId: string,
  inviteToken: string,
): Promise<GroupOrderDetailDto> {
  const tokenHash = sha256Hex(inviteToken.trim());
  const group = await prisma.groupOrder.findUnique({
    where: { inviteTokenHash: tokenHash },
    include: {
      members: { where: { userId } },
    },
  });

  if (!group) {
    throw new AppError("NOT_FOUND", 404, "Group invitation token is invalid.");
  }
  if (group.inviteRevokedAt !== null) {
    throw new AppError("FORBIDDEN", 403, "This group invitation has been revoked.");
  }
  if (group.inviteExpiresAt.getTime() <= Date.now()) {
    throw new AppError("CONFIRMATION_EXPIRED", 409, "Group invitation has expired.");
  }
  if (group.status !== "open") {
    throw new AppError("CONFLICT", 409, "This group order is no longer accepting members.");
  }

  const existingMember = group.members[0];
  if (existingMember) {
    if (existingMember.revokedAt !== null) {
      throw new AppError("FORBIDDEN", 403, "Your access to this group order was revoked.");
    }
    return getGroupOrderForMember(userId, group.id);
  }

  await prisma.groupOrderMember.create({
    data: {
      groupOrderId: group.id,
      userId,
      role: "member",
    },
  });

  await recordAuditEvent({
    userId,
    channel: "web",
    action: "group.member_joined",
    outcome: "allow",
    meta: { groupId: group.id },
  });

  return getGroupOrderForMember(userId, group.id);
}

export async function manageGroupInvite(
  hostUserId: string,
  groupId: string,
  mode: "rotate" | "revoke",
): Promise<{ inviteToken?: string; inviteRevoked: boolean; inviteExpiresAt: string }> {
  const loaded = await loadGroupOrThrow(groupId);
  if (loaded.hostUserId !== hostUserId) {
    throw new AppError("FORBIDDEN", 403, "Only the group host can manage invitations.");
  }

  if (mode === "revoke") {
    const now = new Date();
    await prisma.groupOrder.update({
      where: { id: groupId },
      data: { inviteRevokedAt: now },
    });
    return {
      inviteRevoked: true,
      inviteExpiresAt: loaded.inviteExpiresAt.toISOString(),
    };
  }

  const newInvite = `grp_${generateOpaqueToken(24)}`;
  const newHash = sha256Hex(newInvite);
  const newExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await prisma.groupOrder.update({
    where: { id: groupId },
    data: {
      inviteTokenHash: newHash,
      inviteExpiresAt: newExpires,
      inviteRevokedAt: null,
    },
  });
  return {
    inviteToken: newInvite,
    inviteRevoked: false,
    inviteExpiresAt: newExpires.toISOString(),
  };
}

export async function upsertGroupOrderItem(
  userId: string,
  groupId: string,
  input: z.infer<typeof upsertGroupItemSchema>,
): Promise<GroupOrderDetailDto> {
  await prisma.$transaction(async (tx) => {
    const group = await tx.groupOrder.findUnique({
      where: { id: groupId },
      include: {
        members: {
          where: { revokedAt: null },
          include: {
            user: {
              select: {
                id: true,
                dietaryPreference: true,
                allergenExclusions: { select: { allergen: true } },
              },
            },
          },
        },
      },
    });

    if (!group || !group.members.some((m) => m.userId === userId)) {
      throw new AppError("NOT_FOUND", 404, "Group order not found.");
    }
    if (group.status !== "open") {
      throw new AppError("CONFLICT", 409, "Group order is already finalized.");
    }

    const dish = await tx.dish.findUnique({
      where: { id: input.dishId },
      include: {
        restaurant: true,
        allergens: { select: { allergen: true, severity: true, source: true } },
      },
    });
    if (!dish || !dish.isAvailable) {
      throw new AppError("DISH_UNAVAILABLE", 409, "Dish is unavailable.");
    }
    if (!dish.restaurant.isOpen) {
      throw new AppError(
        "RESTAURANT_CLOSED",
        409,
        `${dish.restaurant.name} is currently closed.`,
      );
    }

    if (group.restaurantId && group.restaurantId !== dish.restaurantId) {
      throw new AppError(
        "RESTAURANT_CONFLICT",
        409,
        "Group order already has dishes from a different restaurant.",
      );
    }

    // Collective group safety enforcement across ALL active group members
    const collectivePolicy = resolveGroupSafetyPolicy(
      group.members.map((m) => ({
        dietaryPreference: m.user.dietaryPreference,
        excludeAllergens: m.user.allergenExclusions.map((a) => a.allergen),
      })),
    );
    const safety = evaluateDishSafety(dish, collectivePolicy);
    if (safety.status === "blocked_dietary") {
      throw new AppError(
        "DIETARY_POLICY_VIOLATION",
        422,
        `Group dietary policy (${collectivePolicy.dietaryType}): ${safety.reasons[0] ?? "dish blocked."}`,
      );
    }
    if (safety.status === "blocked_allergen") {
      throw new AppError(
        "ALLERGEN_POLICY_VIOLATION",
        422,
        `Group allergen exclusion: ${safety.reasons[0] ?? "dish blocked."}`,
      );
    }
    if (safety.status === "needs_verification" && !input.acknowledgeUnknownAllergens) {
      throw new AppError(
        "UNKNOWN_ALLERGENS_UNACKNOWLEDGED",
        422,
        `${dish.name} has unknown allergen metadata and requires acknowledgement for group safety.`,
      );
    }

    await tx.groupOrderItem.upsert({
      where: {
        groupOrderId_memberUserId_dishId: {
          groupOrderId: group.id,
          memberUserId: userId,
          dishId: dish.id,
        },
      },
      create: {
        groupOrderId: group.id,
        memberUserId: userId,
        dishId: dish.id,
        quantity: input.quantity,
        notes: input.notes ? sanitizeUntrustedText(input.notes, 200) : null,
      },
      update: {
        quantity: input.quantity,
        ...(input.notes !== undefined
          ? { notes: input.notes ? sanitizeUntrustedText(input.notes, 200) : null }
          : {}),
      },
    });

    await tx.groupOrder.update({
      where: { id: group.id },
      data: {
        restaurantId: dish.restaurantId,
        // Any cart mutation invalidates pending host preview confirmations
        confirmationTokenHash: null,
        confirmationCartHash: null,
        confirmationExpiresAt: null,
      },
    });
  }, INTERACTIVE_TX_OPTIONS);

  return getGroupOrderForMember(userId, groupId);
}

export async function removeGroupOrderItem(
  userId: string,
  groupId: string,
  itemId: string,
): Promise<GroupOrderDetailDto> {
  await prisma.$transaction(async (tx) => {
    const group = await tx.groupOrder.findUnique({
      where: { id: groupId },
      include: {
        members: { where: { userId, revokedAt: null } },
      },
    });
    if (!group || group.members.length === 0) {
      throw new AppError("NOT_FOUND", 404, "Group order not found.");
    }
    if (group.status !== "open") {
      throw new AppError("CONFLICT", 409, "Group order is already finalized.");
    }

    const item = await tx.groupOrderItem.findFirst({
      where: { id: itemId, groupOrderId: group.id },
    });
    if (!item) {
      throw new AppError("NOT_FOUND", 404, "Group item not found.");
    }
    if (item.memberUserId !== userId) {
      throw new AppError(
        "FORBIDDEN",
        403,
        "Members can only modify or remove their own group items.",
      );
    }

    await tx.groupOrderItem.delete({ where: { id: item.id } });
    const remaining = await tx.groupOrderItem.count({
      where: { groupOrderId: group.id },
    });

    await tx.groupOrder.update({
      where: { id: group.id },
      data: {
        ...(remaining === 0 ? { restaurantId: null } : {}),
        confirmationTokenHash: null,
        confirmationCartHash: null,
        confirmationExpiresAt: null,
      },
    });
  }, INTERACTIVE_TX_OPTIONS);

  return getGroupOrderForMember(userId, groupId);
}

export async function previewGroupOrder(
  hostUserId: string,
  groupId: string,
  acknowledgeUnknownAllergens = false,
): Promise<GroupPreviewDto> {
  const loaded = await loadGroupOrThrow(groupId);
  if (loaded.hostUserId !== hostUserId) {
    throw new AppError("FORBIDDEN", 403, "Only the group host can preview and submit.");
  }
  if (loaded.status !== "open") {
    throw new AppError("CONFLICT", 409, "Group order is already submitted or cancelled.");
  }
  if (!loaded.restaurant || loaded.items.length === 0) {
    throw new AppError("EMPTY_CART", 409, "Group cart is empty.");
  }
  if (!loaded.restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      409,
      `${loaded.restaurant.name} is currently closed.`,
    );
  }

  const collectivePolicy = resolveGroupSafetyPolicy(
    loaded.members.map((m) => ({
      dietaryPreference: m.user.dietaryPreference,
      excludeAllergens: m.user.allergenExclusions.map((a) => a.allergen),
    })),
  );

  let unknownAllergenCount = 0;
  for (const item of loaded.items) {
    if (!item.dish.isAvailable) {
      throw new AppError("DISH_UNAVAILABLE", 409, `${item.dish.name} is no longer available.`);
    }
    const safety = evaluateDishSafety(item.dish, collectivePolicy);
    if (safety.status === "blocked_dietary") {
      throw new AppError(
        "DIETARY_POLICY_VIOLATION",
        422,
        `${item.dish.name} violates collective group dietary safety.`,
      );
    }
    if (safety.status === "blocked_allergen") {
      throw new AppError(
        "ALLERGEN_POLICY_VIOLATION",
        422,
        `${item.dish.name} contains an allergen excluded by a group member.`,
      );
    }
    if (safety.status === "needs_verification") {
      unknownAllergenCount += 1;
    }
  }

  if (unknownAllergenCount > 0 && !acknowledgeUnknownAllergens) {
    throw new AppError(
      "UNKNOWN_ALLERGENS_UNACKNOWLEDGED",
      422,
      "Group order includes dish(es) with unknown allergen status. Host acknowledgement required.",
    );
  }

  const pricing = calculateOrderPricing(
    loaded.items.map((it) => ({
      unitPricePaise: it.dish.pricePaise,
      quantity: it.quantity,
    })),
    {
      packagingFeePaise: loaded.restaurant.packagingFeePaise,
      deliveryFeePaise: loaded.restaurant.deliveryFeePaise,
    },
  );

  const snapshotHash = computeCartSnapshotHash({
    userId: hostUserId,
    restaurantId: loaded.restaurant.id,
    subtotalPaise: pricing.subtotalPaise,
    taxPaise: pricing.taxPaise,
    packagingFeePaise: pricing.packagingFeePaise,
    deliveryFeePaise: pricing.deliveryFeePaise,
    totalPaise: pricing.totalPaise,
    items: loaded.items.map((it) => ({
      dishId: it.dishId,
      quantity: it.quantity,
      unitPricePaise: it.dish.pricePaise,
      notes: it.notes,
    })),
  });

  const confirmationId = `cnf_${generateOpaqueToken(24)}`;
  const tokenHash = sha256Hex(confirmationId);
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.orderConfirmation.create({
      data: {
        userId: hostUserId,
        tokenHash,
        cartSnapshotHash: snapshotHash,
        restaurantId: loaded.restaurant!.id,
        subtotalPaise: pricing.subtotalPaise,
        taxPaise: pricing.taxPaise,
        packagingFeePaise: pricing.packagingFeePaise,
        deliveryFeePaise: pricing.deliveryFeePaise,
        totalPaise: pricing.totalPaise,
        requiresHighValueConfirm: pricing.requiresHighValueConfirmation,
        safetySummaryJson: JSON.stringify({
          groupId: loaded.id,
          collectivePolicy,
          unknownAllergenCount,
          unknownAllergensAcknowledged: acknowledgeUnknownAllergens,
        }),
        expiresAt,
      },
    });

    await tx.groupOrder.update({
      where: { id: loaded.id },
      data: {
        confirmationTokenHash: tokenHash,
        confirmationCartHash: snapshotHash,
        confirmationExpiresAt: expiresAt,
      },
    });
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId: hostUserId,
    channel: "web",
    action: "group.preview_created",
    outcome: "allow",
    meta: { groupId: loaded.id, totalPaise: pricing.totalPaise },
  });

  return {
    groupId: loaded.id,
    confirmationId,
    expiresAt: expiresAt.toISOString(),
    requiresHighValueConfirmation: pricing.requiresHighValueConfirmation,
    highValueThresholdPaise: pricing.highValueThresholdPaise,
    pricing,
    collectivePolicy,
    unknownAllergenCount,
  };
}

export async function placeGroupOrder(
  hostUserId: string,
  groupId: string,
  input: z.infer<typeof placeGroupOrderSchema>,
): Promise<OrderDto> {
  const tokenHash = sha256Hex(input.confirmationId);
  const now = new Date();

  const placedOrder = await prisma.$transaction(async (tx) => {
    const group = await tx.groupOrder.findUnique({
      where: { id: groupId },
      include: {
        restaurant: true,
        members: {
          where: { revokedAt: null },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                dietaryPreference: true,
                allergenExclusions: { select: { allergen: true } },
              },
            },
          },
        },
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
    });

    if (!group || group.hostUserId !== hostUserId) {
      throw new AppError("FORBIDDEN", 403, "Only the group host can place the group order.");
    }
    if (group.status !== "open" || group.orderId) {
      throw new AppError("CONFIRMATION_ALREADY_USED", 409, "Group order has already been placed.");
    }
    if (!group.restaurant || group.items.length === 0) {
      throw new AppError("EMPTY_CART", 409, "Group cart is empty.");
    }

    const confirmation = await tx.orderConfirmation.findFirst({
      where: { tokenHash, userId: hostUserId },
    });
    if (!confirmation || group.confirmationTokenHash !== tokenHash) {
      throw new AppError("CONFIRMATION_INVALID", 409, "Invalid group confirmation ID.");
    }
    if (confirmation.usedAt !== null) {
      throw new AppError("CONFIRMATION_ALREADY_USED", 409, "Confirmation ID already used.");
    }
    if (confirmation.invalidatedAt !== null) {
      throw new AppError("CONFIRMATION_INVALIDATED", 409, "Group preview was invalidated.");
    }
    if (confirmation.expiresAt <= now) {
      throw new AppError("CONFIRMATION_EXPIRED", 409, "Group order confirmation expired.");
    }

    // Re-verify all active members' safety policies
    const collectivePolicy = resolveGroupSafetyPolicy(
      group.members.map((m) => ({
        dietaryPreference: m.user.dietaryPreference,
        excludeAllergens: m.user.allergenExclusions.map((a) => a.allergen),
      })),
    );
    for (const item of group.items) {
      const safety = evaluateDishSafety(item.dish, collectivePolicy);
      if (safety.status === "blocked_dietary") {
        throw new AppError("DIETARY_POLICY_VIOLATION", 422, `${item.dish.name} violates group dietary safety.`);
      }
      if (safety.status === "blocked_allergen") {
        throw new AppError("ALLERGEN_POLICY_VIOLATION", 422, `${item.dish.name} violates group allergen exclusions.`);
      }
    }

    const livePricing = calculateOrderPricing(
      group.items.map((it) => ({
        unitPricePaise: it.dish.pricePaise,
        quantity: it.quantity,
      })),
      {
        packagingFeePaise: group.restaurant.packagingFeePaise,
        deliveryFeePaise: group.restaurant.deliveryFeePaise,
      },
    );

    const liveHash = computeCartSnapshotHash({
      userId: hostUserId,
      restaurantId: group.restaurant.id,
      subtotalPaise: livePricing.subtotalPaise,
      taxPaise: livePricing.taxPaise,
      packagingFeePaise: livePricing.packagingFeePaise,
      deliveryFeePaise: livePricing.deliveryFeePaise,
      totalPaise: livePricing.totalPaise,
      items: group.items.map((it) => ({
        dishId: it.dishId,
        quantity: it.quantity,
        unitPricePaise: it.dish.pricePaise,
        notes: it.notes,
      })),
    });

    if (liveHash !== confirmation.cartSnapshotHash) {
      throw new AppError(
        "CART_MODIFIED_AFTER_PREVIEW",
        409,
        "Group cart changed after preview. Generate a new preview.",
      );
    }

    if (confirmation.requiresHighValueConfirm) {
      if (!input.highValueConfirmationToken || !confirmation.highValueTokenHash) {
        throw new AppError(
          "HIGH_VALUE_CONFIRMATION_REQUIRED",
          409,
          "Group orders above ₹2,000 require explicit high-value step-up confirmation.",
        );
      }
      if (sha256Hex(input.highValueConfirmationToken) !== confirmation.highValueTokenHash) {
        throw new AppError("HIGH_VALUE_TOKEN_INVALID", 409, "Invalid high-value step-up token.");
      }
    }

    const claim = await tx.orderConfirmation.updateMany({
      where: {
        id: confirmation.id,
        userId: hostUserId,
        usedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });
    if (claim.count !== 1) {
      throw new AppError("CONFIRMATION_ALREADY_USED", 409, "Confirmation ID already consumed.");
    }

    const orderNumber = generateOrderNumber(now);
    const createdOrder = await tx.order.create({
      data: {
        orderNumber,
        userId: hostUserId,
        restaurantId: group.restaurant.id,
        confirmationIdRef: confirmation.id,
        status: "confirmed",
        subtotalPaise: livePricing.subtotalPaise,
        taxPaise: livePricing.taxPaise,
        packagingFeePaise: livePricing.packagingFeePaise,
        deliveryFeePaise: livePricing.deliveryFeePaise,
        totalPaise: livePricing.totalPaise,
        estimatedMinutes: group.restaurant.avgPrepMinutes + 12,
        highValueVerified: confirmation.requiresHighValueConfirm,
        items: {
          create: group.items.map((it) => ({
            dishId: it.dishId,
            dishNameSnapshot: it.dish.name,
            dietaryTypeSnapshot: it.dish.dietaryType,
            unitPricePaise: it.dish.pricePaise,
            quantity: it.quantity,
            notes: it.notes,
          })),
        },
        statusEvents: {
          create: {
            status: "confirmed",
            note: `Group order "${group.title}" confirmed by host (${group.members.length} members).`,
          },
        },
      },
      include: {
        restaurant: {
          select: { id: true, slug: true, name: true, city: true, locality: true },
        },
        items: true,
        statusEvents: { orderBy: { createdAt: "asc" } },
      },
    });

    await tx.groupOrder.update({
      where: { id: group.id },
      data: {
        status: "submitted",
        orderId: createdOrder.id,
      },
    });

    return {
      id: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      status: createdOrder.status as OrderDto["status"],
      restaurant: createdOrder.restaurant,
      subtotalPaise: createdOrder.subtotalPaise,
      taxPaise: createdOrder.taxPaise,
      packagingFeePaise: createdOrder.packagingFeePaise,
      deliveryFeePaise: createdOrder.deliveryFeePaise,
      totalPaise: createdOrder.totalPaise,
      currency: createdOrder.currency,
      estimatedMinutes: createdOrder.estimatedMinutes,
      highValueVerified: createdOrder.highValueVerified,
      cancelReason: createdOrder.cancelReason,
      cancelledAt: createdOrder.cancelledAt ? createdOrder.cancelledAt.toISOString() : null,
      placedAt: createdOrder.placedAt.toISOString(),
      items: createdOrder.items.map((it) => ({
        id: it.id,
        dishId: it.dishId,
        dishName: it.dishNameSnapshot,
        dietaryType: it.dietaryTypeSnapshot,
        unitPricePaise: it.unitPricePaise,
        quantity: it.quantity,
        notes: it.notes,
      })),
      statusEvents: createdOrder.statusEvents.map((ev) => ({
        id: ev.id,
        status: ev.status,
        note: ev.note,
        createdAt: ev.createdAt.toISOString(),
      })),
    };
  }, INTERACTIVE_TX_OPTIONS);

  await recordAuditEvent({
    userId: hostUserId,
    channel: "web",
    action: "group.order_placed",
    outcome: "allow",
    meta: { groupId, orderId: placedOrder.id, totalPaise: placedOrder.totalPaise },
  });

  return placedOrder;
}
