import { z } from "zod";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { recordAuditEvent } from "@/server/services/audit-service";
import { sanitizeUntrustedText } from "@/server/ai/prompt-safety";

export const MEMORY_CATEGORIES = [
  "cuisine",
  "category",
  "dish",
  "budget",
  "note",
] as const;

export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];

export const memoryConsentSchema = z
  .object({
    consent: z.boolean(),
  })
  .strict();

export const createMemoryItemSchema = z
  .object({
    category: z.enum(MEMORY_CATEGORIES),
    value: z.string().trim().min(1).max(120),
    source: z.enum(["explicit", "learned"]).default("explicit"),
  })
  .strict();

export const updateMemoryItemSchema = z
  .object({
    value: z.string().trim().min(1).max(120),
  })
  .strict();

export interface FoodMemoryItemDto {
  id: string;
  category: MemoryCategory;
  value: string;
  source: "explicit" | "learned";
  createdAt: string;
  updatedAt: string;
}

export interface FoodMemoryStateDto {
  consent: boolean;
  items: FoodMemoryItemDto[];
}

function toDto(row: {
  id: string;
  category: string;
  value: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}): FoodMemoryItemDto {
  return {
    id: row.id,
    category: row.category as MemoryCategory,
    value: row.value,
    source: row.source === "learned" ? "learned" : "explicit",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getFoodMemoryState(
  userId: string,
): Promise<FoodMemoryStateDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      foodMemoryConsent: true,
      foodMemories: {
        orderBy: { updatedAt: "desc" },
        take: 50,
      },
    },
  });

  if (!user) {
    throw new AppError("NOT_FOUND", 404, "User not found.");
  }

  return {
    consent: user.foodMemoryConsent,
    items: user.foodMemories.map(toDto),
  };
}

export async function setFoodMemoryConsent(
  userId: string,
  consent: boolean,
): Promise<FoodMemoryStateDto> {
  await prisma.user.update({
    where: { id: userId },
    data: { foodMemoryConsent: consent },
  });

  await recordAuditEvent({
    userId,
    channel: "concierge",
    action: consent ? "memory.consent_enabled" : "memory.consent_disabled",
    outcome: "allow",
  });

  return getFoodMemoryState(userId);
}

export async function upsertFoodMemoryItem(
  userId: string,
  input: { category: MemoryCategory; value: string; source?: "explicit" | "learned" },
): Promise<FoodMemoryItemDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { foodMemoryConsent: true },
  });
  if (!user) {
    throw new AppError("NOT_FOUND", 404, "User not found.");
  }
  if (!user.foodMemoryConsent) {
    throw new AppError(
      "FORBIDDEN",
      403,
      "Adaptive food memory is disabled. Enable consent before saving memories.",
    );
  }

  const cleanValue = sanitizeUntrustedText(input.value, 120);
  if (!cleanValue) {
    throw new AppError("VALIDATION_ERROR", 400, "Memory value cannot be empty.");
  }

  const saved = await prisma.foodMemoryItem.upsert({
    where: {
      userId_category_value: {
        userId,
        category: input.category,
        value: cleanValue,
      },
    },
    update: {
      source: input.source ?? "explicit",
      updatedAt: new Date(),
    },
    create: {
      userId,
      category: input.category,
      value: cleanValue,
      source: input.source ?? "explicit",
    },
  });

  await recordAuditEvent({
    userId,
    channel: "concierge",
    action: "memory.item_saved",
    outcome: "allow",
    meta: { category: input.category, source: input.source ?? "explicit" },
  });

  return toDto(saved);
}

export async function updateFoodMemoryItem(
  userId: string,
  itemId: string,
  value: string,
): Promise<FoodMemoryItemDto> {
  const existing = await prisma.foodMemoryItem.findFirst({
    where: { id: itemId, userId },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", 404, "Memory item not found.");
  }

  const cleanValue = sanitizeUntrustedText(value, 120);
  if (!cleanValue) {
    throw new AppError("VALIDATION_ERROR", 400, "Memory value cannot be empty.");
  }

  const updated = await prisma.foodMemoryItem.update({
    where: { id: existing.id },
    data: { value: cleanValue, source: "explicit" },
  });

  return toDto(updated);
}

export async function deleteFoodMemoryItem(
  userId: string,
  itemId: string,
): Promise<void> {
  const deleted = await prisma.foodMemoryItem.deleteMany({
    where: { id: itemId, userId },
  });
  if (deleted.count === 0) {
    throw new AppError("NOT_FOUND", 404, "Memory item not found.");
  }
  await recordAuditEvent({
    userId,
    channel: "concierge",
    action: "memory.item_deleted",
    outcome: "allow",
  });
}

export async function clearAllFoodMemory(userId: string): Promise<number> {
  const deleted = await prisma.foodMemoryItem.deleteMany({
    where: { userId },
  });
  await recordAuditEvent({
    userId,
    channel: "concierge",
    action: "memory.cleared_all",
    outcome: "allow",
    meta: { count: deleted.count },
  });
  return deleted.count;
}

const CUISINE_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: "South Indian", pattern: /\b(south\s+indian|dosa|idli|pongal|uttapam)\b/i },
  { label: "North Indian", pattern: /\b(north\s+indian|paneer|dal|naan|roti|thali)\b/i },
  { label: "Biryani", pattern: /\bbiryani\b/i },
  { label: "Healthy Bowls", pattern: /\b(salad|bowl|millet|quinoa)\b/i },
];

/**
 * Learns non-sensitive food preferences (cuisine, budget) ONLY when the user
 * has explicitly enabled `foodMemoryConsent`. Never stores dietary/allergen
 * exclusions here (those live in User.dietaryPreference & UserAllergenExclusion).
 */
export async function learnFromMessageIfConsented(
  userId: string,
  message: string,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { foodMemoryConsent: true },
  });
  if (!user?.foodMemoryConsent) return;

  for (const { label, pattern } of CUISINE_PATTERNS) {
    if (pattern.test(message)) {
      await upsertFoodMemoryItem(userId, {
        category: "cuisine",
        value: label,
        source: "learned",
      }).catch(() => {});
    }
  }

  const budgetMatch = /(?:under|below|max|within|<=|₹\s*|rs\.?\s*)\s*(?:₹|rs\.?)?\s*(\d{2,5})/i.exec(
    message,
  );
  if (budgetMatch?.[1]) {
    const val = Number(budgetMatch[1]);
    if (Number.isFinite(val) && val >= 50 && val <= 10_000) {
      await upsertFoodMemoryItem(userId, {
        category: "budget",
        value: `Under ₹${val}`,
        source: "learned",
      }).catch(() => {});
    }
  }
}
