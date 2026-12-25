export const ORDER_STATUSES = [
  "placed",
  "accepted",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Placed",
  accepted: "Accepted by Kitchen",
  confirmed: "Confirmed",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const CANCELLABLE_STATUSES: readonly OrderStatus[] = [
  "placed",
  "accepted",
  "confirmed",
  "preparing",
] as const;

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["accepted", "preparing", "cancelled"],
  accepted: ["preparing", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const DEMO_PROGRESSION_SEQUENCE: readonly OrderStatus[] = [
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
] as const;

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function canCancelOrder(status: string): boolean {
  return (CANCELLABLE_STATUSES as readonly string[]).includes(status);
}

export function getNextDemoStatus(current: string): OrderStatus | null {
  if (current === "placed") return "accepted";
  if (current === "accepted") return "preparing";
  const idx = (DEMO_PROGRESSION_SEQUENCE as readonly string[]).indexOf(current);
  if (idx === -1 || idx >= DEMO_PROGRESSION_SEQUENCE.length - 1) {
    return null;
  }
  return DEMO_PROGRESSION_SEQUENCE[idx + 1] ?? null;
}
