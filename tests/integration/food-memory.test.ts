import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import {
  clearAllFoodMemory,
  deleteFoodMemoryItem,
  getFoodMemoryState,
  learnFromMessageIfConsented,
  setFoodMemoryConsent,
  updateFoodMemoryItem,
  upsertFoodMemoryItem,
} from "@/server/services/food-memory-service";

let userAId = "";
let userBId = "";

beforeAll(async () => {
  const passwordHash = await hashPassword("MemoryTestPass#2026");
  const userA = await prisma.user.upsert({
    where: { email: "memory-a@twiggy.test" },
    update: { foodMemoryConsent: false, dietaryPreference: "jain" },
    create: {
      email: "memory-a@twiggy.test",
      name: "Memory User A",
      passwordHash,
      foodMemoryConsent: false,
      dietaryPreference: "jain",
    },
  });
  userAId = userA.id;

  const userB = await prisma.user.upsert({
    where: { email: "memory-b@twiggy.test" },
    update: { foodMemoryConsent: false },
    create: {
      email: "memory-b@twiggy.test",
      name: "Memory User B",
      passwordHash,
      foodMemoryConsent: false,
    },
  });
  userBId = userB.id;

  await prisma.foodMemoryItem.deleteMany({ where: { userId: { in: [userAId, userBId] } } });
});

describe("adaptive food memory integration", () => {
  it("requires explicit opt-in consent before saving or learning memories", async () => {
    await expect(
      upsertFoodMemoryItem(userAId, { category: "cuisine", value: "South Indian" }),
    ).rejects.toThrow(/disabled/i);

    await learnFromMessageIfConsented(userAId, "I love South Indian dosa under ₹300");
    const state = await getFoodMemoryState(userAId);
    expect(state.consent).toBe(false);
    expect(state.items).toHaveLength(0);
  });

  it("supports opt-in, learning, editing, individual delete, clear-all, disable, and user isolation", async () => {
    await setFoodMemoryConsent(userAId, true);
    await learnFromMessageIfConsented(userAId, "Find South Indian dosa under ₹350");

    let state = await getFoodMemoryState(userAId);
    expect(state.consent).toBe(true);
    expect(state.items.some((i) => i.category === "cuisine" && i.value === "South Indian")).toBe(true);

    const added = await upsertFoodMemoryItem(userAId, {
      category: "note",
      value: "Prefer less spicy",
      source: "explicit",
    });

    // Cross-user isolation (IDOR)
    await expect(updateFoodMemoryItem(userBId, added.id, "Hacked")).rejects.toThrow(/not found/i);
    await expect(deleteFoodMemoryItem(userBId, added.id)).rejects.toThrow(/not found/i);

    const updated = await updateFoodMemoryItem(userAId, added.id, "Mild spice only");
    expect(updated.value).toBe("Mild spice only");

    await deleteFoodMemoryItem(userAId, added.id);
    state = await getFoodMemoryState(userAId);
    expect(state.items.some((i) => i.id === added.id)).toBe(false);

    // Disable stops future collection
    await setFoodMemoryConsent(userAId, false);
    await learnFromMessageIfConsented(userAId, "I also want Biryani under ₹400");
    state = await getFoodMemoryState(userAId);
    expect(state.items.some((i) => i.value === "Biryani")).toBe(false);

    // Clear all
    const cleared = await clearAllFoodMemory(userAId);
    expect(cleared).toBeGreaterThanOrEqual(1);
    state = await getFoodMemoryState(userAId);
    expect(state.items).toHaveLength(0);
  });
});
