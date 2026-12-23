import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export const metadata: Metadata = {
  title: "Orders",
};

export default function OrdersPage() {
  return (
    <PlaceholderPage
      phaseLabel="Scheduled for Phase 3"
      title="Orders & Live Journey"
      description="Review itemized order ledgers, single-use confirmation history, simulated delivery progression, and guarded cancellations for eligible active orders."
      highlights={[
        "Integer-paise totals with explicit GST, packaging, and delivery breakdown",
        "Single-use, expiring confirmation IDs bound to cart snapshots",
        "Step-up verification required for orders strictly above ₹2,000",
        "Status timeline with cancellation limited to confirmed / preparing",
      ]}
      actions={[
        { href: "/discover", label: "Discovery roadmap", variant: "secondary" },
        { href: "/auth/sign-in", label: "Sign in", variant: "primary" },
      ]}
    />
  );
}
