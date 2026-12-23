import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CartClient } from "@/components/cart/cart-client";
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
    <section className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-warm">
          Confirmation Gate · Integer-Paise Ledger
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
          Your Cart &amp; Order Preview
        </h1>
      </div>

      <CartClient initialCart={cart} />
    </section>
  );
}
