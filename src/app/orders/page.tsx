import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Receipt, ShieldCheck } from "lucide-react";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatInr } from "@/lib/domain/catalog";
import { ORDER_STATUS_LABELS } from "@/lib/domain/orders";
import { getCurrentUser } from "@/server/auth/session";
import { listOrders } from "@/server/services/order-service";

export const metadata: Metadata = {
  title: "Orders",
};

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/orders");
  }

  const orders = await listOrders(user.id);

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Verified Order Ledger"
        title="Your Orders"
        description="Every order below passed deterministic safety checks, single-use confirmation verification, and atomic placement."
        tone="linen"
        maxWidth="max-w-5xl"
        rightSlot={
          <Link
            href="/discover"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Discover kitchens
          </Link>
        }
      />

      <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {orders.length === 0 ? (
          <Card className="p-10 text-center">
            <Receipt className="mx-auto h-8 w-8 text-ink-secondary/60" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-medium text-ink-primary">
              No orders yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              Orders appear here only after explicit preview confirmation and
              atomic placement.
            </p>
            <Link
              href="/discover"
              className={`${buttonVariants({ variant: "primary", size: "md" })} mt-5`}
            >
              Explore kitchens
            </Link>
          </Card>
        ) : (
          <div className="divide-y divide-border-hairline overflow-hidden rounded-3xl border border-border-hairline bg-surface-card">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="group flex flex-col gap-3 p-5 transition-colors hover:bg-surface-subtle/50 sm:flex-row sm:items-center sm:justify-between sm:p-6"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-primary">
                      {order.orderNumber}
                    </span>
                    <span className="rounded-full border border-border-hairline bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-primary">
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </span>
                    {order.highValueVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-accent-primary/25 bg-accent-primary/10 px-2 py-0.5 text-[10px] font-medium text-accent-primary">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        &gt;₹2k verified
                      </span>
                    ) : null}
                  </div>
                  <p className="font-display text-2xl font-medium text-ink-primary group-hover:text-surface-forest">
                    {order.restaurant.name}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {order.items.length} dish{order.items.length === 1 ? "" : "es"} ·{" "}
                    {new Date(order.placedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-lg font-semibold text-ink-primary">
                    {formatInr(order.totalPaise)}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-ink-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-surface-forest"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
