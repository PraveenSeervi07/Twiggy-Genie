import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { OrderActions } from "@/components/orders/order-actions";
import { OrderJourneyRoad } from "@/components/orders/order-journey-road";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInr } from "@/lib/domain/catalog";
import { ORDER_STATUS_LABELS } from "@/lib/domain/orders";
import { getCurrentUser } from "@/server/auth/session";
import { getServerEnv } from "@/server/env";
import { AppError } from "@/server/errors";
import { getOrderById } from "@/server/services/order-service";

export const metadata: Metadata = {
  title: "Order Journey",
};

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/orders");
  }

  const { id } = await params;
  let order;
  try {
    order = await getOrderById(user.id, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const env = getServerEnv();

  return (
    <section className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-accent-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-ink-secondary">
              {order.orderNumber}
            </span>
            <span className="rounded-full border border-accent-primary/30 bg-accent-primary/10 px-3 py-0.5 text-xs font-semibold text-accent-primary">
              {ORDER_STATUS_LABELS[order.status] ?? order.status}
            </span>
            {order.highValueVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent-primary/25 bg-accent-primary/10 px-2.5 py-0.5 text-xs font-medium text-accent-primary">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                &gt;₹2,000 Step-Up Verified
              </span>
            ) : null}
          </div>
          <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary">
            {order.restaurant.name}
          </h1>
          <p className="flex items-center gap-1.5 font-mono text-xs text-ink-secondary">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Estimated ~{order.estimatedMinutes} min · Placed{" "}
              {new Date(order.placedAt).toLocaleString()}
            </span>
          </p>
        </div>

        <span className="font-mono text-2xl font-semibold text-ink-primary">
          {formatInr(order.totalPaise)}
        </span>
      </div>

      {/* Page Road Progress Visualizer */}
      <OrderJourneyRoad status={order.status} />

      {/* Simulated Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Order Journey Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-4">
            {order.statusEvents.map((ev) => (
              <li key={ev.id} className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-ink-primary">
                    {ORDER_STATUS_LABELS[ev.status as keyof typeof ORDER_STATUS_LABELS] ??
                      ev.status}
                  </p>
                  {ev.note ? (
                    <p className="text-xs text-ink-secondary">{ev.note}</p>
                  ) : null}
                  <p className="font-mono text-[11px] text-ink-secondary">
                    {new Date(ev.createdAt).toLocaleString()}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Itemized Receipt */}
      <Card>
        <CardHeader>
          <CardTitle>Itemized Receipt</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y divide-border-hairline text-sm">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-2.5"
              >
                <div>
                  <span className="font-medium text-ink-primary">
                    {item.quantity} × {item.dishName}
                  </span>
                  {item.notes ? (
                    <p className="text-xs text-ink-secondary">Note: {item.notes}</p>
                  ) : null}
                </div>
                <span className="font-mono text-ink-primary">
                  {formatInr(item.unitPricePaise * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="space-y-1.5 border-t border-border-hairline pt-3 text-sm">
            <div className="flex justify-between text-ink-secondary">
              <dt>Subtotal</dt>
              <dd className="font-mono">{formatInr(order.subtotalPaise)}</dd>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <dt>5% GST (simulated)</dt>
              <dd className="font-mono">{formatInr(order.taxPaise)}</dd>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <dt>Packaging</dt>
              <dd className="font-mono">{formatInr(order.packagingFeePaise)}</dd>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <dt>Delivery</dt>
              <dd className="font-mono">{formatInr(order.deliveryFeePaise)}</dd>
            </div>
            <div className="flex justify-between border-t border-border-hairline pt-2 font-semibold text-ink-primary">
              <dt>Total paid (simulated)</dt>
              <dd className="font-mono">{formatInr(order.totalPaise)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <OrderActions
        orderId={order.id}
        status={order.status}
        enableDemoControls={env.ENABLE_DEMO_CONTROLS}
      />
    </section>
  );
}
