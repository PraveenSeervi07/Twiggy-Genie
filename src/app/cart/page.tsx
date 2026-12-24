import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CartClient } from "@/components/cart/cart-client";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { getCurrentUser } from "@/server/auth/session";
import { getCart } from "@/server/services/cart-service";

export const metadata: Metadata = {
  title: "Cart & Order Preview",
};

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/cart");
  }

  const cart = await getCart(user.id);

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Confirmation Gate · Integer-Paise Ledger"
        title="Cart & Order Preview"
        description="Every preview issues a single-use, 10-minute confirmation ID bound to your cart snapshot. Orders above ₹2,000 require explicit human step-up verification."
        tone="linen"
        maxWidth="max-w-6xl"
      />
      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <CartClient initialCart={cart} />
      </section>
    </div>
  );
}
