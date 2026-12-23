import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Receipt, ShieldCheck } from "lucide-react";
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
    <section className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-warm">
            Verified Order Ledger
          </p>
          <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
            Your Orders
          </h1>
        </div>
        <Link
          href="/discover"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Discover more
        </Link>
      </div>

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
        </Card>
      ) : (
        <div className="grid gap-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="group flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-5 transition-colors hover:border-accent-primary/40 sm:flex-row sm:items-center sm:justify-between"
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
                <p className="font-display text-xl font-medium text-ink-primary group-hover:text-accent-primary">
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
                <ArrowRight className="h-4 w-4 text-ink-secondary group-hover:text-accent-primary" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
