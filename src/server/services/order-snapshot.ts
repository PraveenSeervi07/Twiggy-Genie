import { createHash, randomBytes } from "node:crypto";

export interface CartSnapshotItem {
  dishId: string;
  quantity: number;
  unitPricePaise: number;
  notes: string | null;
}

export interface CartSnapshotInput {
  userId: string;
  restaurantId: string;
  subtotalPaise: number;
  taxPaise: number;
  packagingFeePaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  items: readonly CartSnapshotItem[];
}

export function computeCartSnapshotHash(input: CartSnapshotInput): string {
  const sortedItems = [...input.items]
    .map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      notes: item.notes ?? "",
    }))
    .sort((a, b) => a.dishId.localeCompare(b.dishId));

  const canonical = JSON.stringify({
    userId: input.userId,
    restaurantId: input.restaurantId,
    subtotalPaise: input.subtotalPaise,
    taxPaise: input.taxPaise,
    packagingFeePaise: input.packagingFeePaise,
    deliveryFeePaise: input.deliveryFeePaise,
    totalPaise: input.totalPaise,
    items: sortedItems,
  });

  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

export function generateOrderNumber(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `TG-${year}-${suffix}`;
}
