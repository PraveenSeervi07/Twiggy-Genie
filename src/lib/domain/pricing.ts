/**
 * Pure integer-paise pricing rules validated against .planning/ARCHITECTURE.md § 4.3
 * and Prisma Restaurant fee columns (packagingFeePaise, deliveryFeePaise).
 *
 * Strictly zero floating-point rupees in calculations.
 */

export const HIGH_VALUE_THRESHOLD_PAISE = 200_000; // ₹2,000.00 (step-up triggers STRICTLY above this)
export const GST_RATE_BPS = 500; // 5% simulated GST on subtotal (500 / 10,000)

export interface PricedLineItem {
  unitPricePaise: number;
  quantity: number;
}

export interface OrderFeeInputs {
  packagingFeePaise: number;
  deliveryFeePaise: number;
}

export interface OrderPricingBreakdown {
  subtotalPaise: number;
  taxPaise: number;
  taxLabel: string;
  packagingFeePaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  requiresHighValueConfirmation: boolean;
  highValueThresholdPaise: number;
}

export function calculateOrderPricing(
  items: readonly PricedLineItem[],
  fees: OrderFeeInputs,
): OrderPricingBreakdown {
  const subtotalPaise = items.reduce(
    (sum, item) => sum + item.unitPricePaise * item.quantity,
    0,
  );

  if (items.length === 0 || subtotalPaise <= 0) {
    return {
      subtotalPaise: 0,
      taxPaise: 0,
      taxLabel: "5% GST (simulated)",
      packagingFeePaise: 0,
      deliveryFeePaise: 0,
      totalPaise: 0,
      requiresHighValueConfirmation: false,
      highValueThresholdPaise: HIGH_VALUE_THRESHOLD_PAISE,
    };
  }

  const taxPaise = Math.round((subtotalPaise * GST_RATE_BPS) / 10_000);
  const packagingFeePaise = Math.max(0, Math.trunc(fees.packagingFeePaise));
  const deliveryFeePaise = Math.max(0, Math.trunc(fees.deliveryFeePaise));
  const totalPaise =
    subtotalPaise + taxPaise + packagingFeePaise + deliveryFeePaise;

  return {
    subtotalPaise,
    taxPaise,
    taxLabel: "5% GST (simulated)",
    packagingFeePaise,
    deliveryFeePaise,
    totalPaise,
    requiresHighValueConfirmation: totalPaise > HIGH_VALUE_THRESHOLD_PAISE,
    highValueThresholdPaise: HIGH_VALUE_THRESHOLD_PAISE,
  };
}
