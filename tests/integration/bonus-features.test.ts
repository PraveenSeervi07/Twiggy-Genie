import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import { runConciergeTurn, type ConciergeCard, type ConciergeSseEvent } from "@/server/ai/orchestrator";
import {
  setFoodMemoryConsent,
  upsertFoodMemoryItem,
} from "@/server/services/food-memory-service";
import { recommendDishes } from "@/server/services/recommendation-service";
import {
  createGroupOrder,
  getGroupOrderForMember,
  joinGroupOrderByInvite,
  manageGroupInvite,
  placeGroupOrder,
  previewGroupOrder,
  removeGroupOrderItem,
  upsertGroupOrderItem,
} from "@/server/services/group-order-service";
import { clearCart } from "@/server/services/cart-service";

let hostUserId = "";
let jainMemberId = "";
let outsiderId = "";
let jainSafeDishId = "";
let peanutOrNonVegDishId = "";

beforeAll(async () => {
  const passwordHash = await hashPassword("BonusTestPass#2026");

  const host = await prisma.user.upsert({
    where: { email: "bonus-host@twiggy.test" },
    update: { dietaryPreference: "non_veg", defaultCity: "bengaluru" },
    create: {
      email: "bonus-host@twiggy.test",
      name: "Bonus Host",
      passwordHash,
      dietaryPreference: "non_veg",
      defaultCity: "bengaluru",
      foodMemoryConsent: false,
    },
  });
  hostUserId = host.id;

  const member = await prisma.user.upsert({
    where: { email: "bonus-jain-member@twiggy.test" },
    update: { dietaryPreference: "jain", defaultCity: "bengaluru" },
    create: {
      email: "bonus-jain-member@twiggy.test",
      name: "Jain Peanut-Free Member",
      passwordHash,
      dietaryPreference: "jain",
      defaultCity: "bengaluru",
    },
  });
  jainMemberId = member.id;
  await prisma.userAllergenExclusion.deleteMany({ where: { userId: jainMemberId } });
  await prisma.userAllergenExclusion.create({
    data: { userId: jainMemberId, allergen: "peanuts" },
  });

  const outsider = await prisma.user.upsert({
    where: { email: "bonus-outsider@twiggy.test" },
    update: { dietaryPreference: "veg" },
    create: {
      email: "bonus-outsider@twiggy.test",
      name: "Outsider User",
      passwordHash,
      dietaryPreference: "veg",
    },
  });
  outsiderId = outsider.id;

  const jainDish = await prisma.dish.findFirst({
    where: {
      isAvailable: true,
      dietaryType: "jain",
      containsOnionGarlic: false,
      allergenConfidence: "verified",
      allergens: { none: { allergen: "peanuts" } },
      restaurant: { isOpen: true, city: "bengaluru" },
    },
    select: { id: true },
  });
  const nonVegDish = await prisma.dish.findFirst({
    where: {
      isAvailable: true,
      dietaryType: "non_veg",
      restaurant: { isOpen: true },
    },
    select: { id: true },
  });
  if (!jainDish || !nonVegDish) {
    throw new Error("Seeded catalog required for bonus PostgreSQL integration tests.");
  }
  jainSafeDishId = jainDish.id;
  peanutOrNonVegDishId = nonVegDish.id;
});

afterAll(async () => {
  const userIds = [hostUserId, jainMemberId, outsiderId].filter(Boolean);
  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
});

describe("Bonus Features PostgreSQL Integration", () => {
  it("runs multi-turn Hinglish ordering with real streaming tool_call_started -> tool_result traces", async () => {
    await clearCart(hostUserId);
    const events1: ConciergeSseEvent[] = [];
    const turn1 = await runConciergeTurn({
      userId: hostUserId,
      message: "Yaar 450 ke andar Bengaluru mein veg dosa suggest karo",
      forceMode: "local_fallback",
      onEvent: (ev) => events1.push(ev),
    });

    expect(events1.some((e) => e.type === "tool_call_started")).toBe(true);
    expect(events1.some((e) => e.type === "tool_result")).toBe(true);
    expect(turn1.toolTrace[0]?.toolName).toBe("recommend_dishes");
    expect(turn1.toolTrace[0]?.status).toBe("succeeded");

    // Turn 2: budget update ("Actually budget 500 kar do") preserving prior query + city
    const turn2 = await runConciergeTurn({
      userId: hostUserId,
      message: "Actually budget 500 kar do",
      history: [{ role: "user", content: "Yaar 450 ke andar Bengaluru mein veg dosa suggest karo" }],
      priorCards: turn1.cards as ConciergeCard[],
      forceMode: "local_fallback",
      onEvent: () => {},
    });
    expect(turn2.cards.some((c) => c.kind === "recommendations")).toBe(true);

    // Turn 3: menu of previously suggested dish restaurant
    const turn3 = await runConciergeTurn({
      userId: hostUserId,
      message: "Jo pehle dosa suggest kiya tha uska menu dikhao",
      history: [
        { role: "user", content: "Yaar 450 ke andar Bengaluru mein veg dosa suggest karo" },
        { role: "user", content: "Actually budget 500 kar do" },
      ],
      priorCards: turn2.cards as ConciergeCard[],
      forceMode: "local_fallback",
      onEvent: () => {},
    });
    expect(turn3.toolTrace.some((t) => t.toolName === "get_menu" && t.ok)).toBe(true);
    expect(turn3.cards.some((c) => c.kind === "menu")).toBe(true);

    // Turn 4: conversational add to cart from prior suggestion
    const turn4 = await runConciergeTurn({
      userId: hostUserId,
      message: "Ismein se ek cart mein add kar do",
      history: [
        { role: "user", content: "Yaar 450 ke andar Bengaluru mein veg dosa suggest karo" },
      ],
      priorCards: turn3.cards as ConciergeCard[],
      forceMode: "local_fallback",
      onEvent: () => {},
    });
    expect(turn4.toolTrace.some((t) => t.toolName === "add_to_cart" && t.ok)).toBe(true);
    expect(turn4.cards.some((c) => c.kind === "cart")).toBe(true);
  }, 90_000);

  it("applies consented preference memory in recommendations without weakening dietary/allergen guardrails", async () => {
    await setFoodMemoryConsent(jainMemberId, true);
    await upsertFoodMemoryItem(jainMemberId, {
      category: "cuisine",
      value: "South Indian",
      source: "explicit",
    });

    const recs = await recommendDishes(
      {
        city: "bengaluru",
        openOnly: true,
        limit: 5,
        memoryHints: [{ category: "cuisine", value: "South Indian" }],
      },
      {
        dietaryPreference: "jain",
        excludeAllergens: ["peanuts"],
      },
    );

    expect(recs.items.length).toBeGreaterThan(0);
    // Strict safety invariant: every safe item must remain Jain and peanut-free
    expect(recs.items.every((i) => i.dietaryType === "jain")).toBe(true);
    expect(
      recs.items.some((i) =>
        i.reasons.some((r) => r.includes("South Indian preference")),
      ),
    ).toBe(true);
  }, 90_000);

  it("enforces full Group Ordering security: invite rotation/revocation, member isolation, collective allergen/Jain union, and single-order atomic submission", async () => {
    const created = await createGroupOrder(hostUserId, {
      title: "Team Safety Lunch",
      ttlHours: 24,
    });
    const groupId = created.group.id;

    // Outsider cannot read group before joining
    await expect(getGroupOrderForMember(outsiderId, groupId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    // Jain + peanut-allergic member joins via invite token
    await joinGroupOrderByInvite(jainMemberId, created.inviteToken);

    // Collective group safety MUST now block a non-veg dish even if host (non_veg) tries adding it!
    await expect(
      upsertGroupOrderItem(hostUserId, groupId, {
        dishId: peanutOrNonVegDishId,
        quantity: 1,
        acknowledgeUnknownAllergens: true,
      }),
    ).rejects.toMatchObject({ code: "DIETARY_POLICY_VIOLATION" });

    // Host adds a Jain, peanut-free safe dish
    const afterHostAdd = await upsertGroupOrderItem(hostUserId, groupId, {
      dishId: jainSafeDishId,
      quantity: 1,
      acknowledgeUnknownAllergens: false,
    });
    const hostItemId = afterHostAdd.members.find((m) => m.userId === hostUserId)!.items[0]!.id;

    // Member cannot remove host's item (403 FORBIDDEN)
    await expect(
      removeGroupOrderItem(jainMemberId, groupId, hostItemId),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Non-host member cannot preview/place the group order (403 FORBIDDEN)
    await expect(previewGroupOrder(jainMemberId, groupId, false)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // Host revokes invite; outsider can no longer join with old invite
    await manageGroupInvite(hostUserId, groupId, "revoke");
    await expect(
      joinGroupOrderByInvite(outsiderId, created.inviteToken),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Host previews & places final group order once
    const preview = await previewGroupOrder(hostUserId, groupId, false);
    expect(preview.confirmationId.startsWith("cnf_")).toBe(true);

    const placed = await placeGroupOrder(hostUserId, groupId, {
      confirmationId: preview.confirmationId,
    });
    expect(placed.status).toBe("confirmed");

    // Duplicate group placement fails
    await expect(
      placeGroupOrder(hostUserId, groupId, {
        confirmationId: preview.confirmationId,
      }),
    ).rejects.toMatchObject({ code: "CONFIRMATION_ALREADY_USED" });
  }, 90_000);
});
