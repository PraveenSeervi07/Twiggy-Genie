import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LiveOrderTracker } from "@/components/orders/live-order-tracker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInr } from "@/lib/domain/catalog";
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

      <LiveOrderTracker
        initialOrder={order}
        enableDemoControls={env.ENABLE_DEMO_CONTROLS}
      />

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
    </section>
  );
}
