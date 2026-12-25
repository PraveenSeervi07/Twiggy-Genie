"use client";

import * as React from "react";
import { CheckCircle2, Clock, Radio, ShieldCheck, WifiOff } from "lucide-react";
import { OrderActions } from "@/components/orders/order-actions";
import { OrderJourneyRoad } from "@/components/orders/order-journey-road";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInr } from "@/lib/domain/catalog";
import { ORDER_STATUS_LABELS } from "@/lib/domain/orders";
import type { OrderDto } from "@/server/services/order-service";

export function LiveOrderTracker({
  initialOrder,
  enableDemoControls,
}: {
  initialOrder: OrderDto;
  enableDemoControls: boolean;
}) {
  const [order, setOrder] = React.useState<OrderDto>(initialOrder);
  const [streamState, setStreamState] = React.useState<
    "connecting" | "live" | "reconnecting" | "terminal"
  >(
    initialOrder.status === "delivered" || initialOrder.status === "cancelled"
      ? "terminal"
      : "connecting",
  );

  // Sync if Server Component refreshes props after an action
  React.useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  React.useEffect(() => {
    if (order.status === "delivered" || order.status === "cancelled") {
      setStreamState("terminal");
      return;
    }

    let es: EventSource | null = null;
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (cancelled) return;
      setStreamState("connecting");
      es = new EventSource(`/api/v1/orders/${encodeURIComponent(order.id)}/stream`);

      es.addEventListener("snapshot", (ev) => {
        if (cancelled) return;
        setStreamState("live");
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as { order?: OrderDto };
          if (parsed.order) setOrder(parsed.order);
        } catch {
          // Ignore malformed frame
        }
      });

      es.addEventListener("status_update", (ev) => {
        if (cancelled) return;
        setStreamState("live");
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as { order?: OrderDto };
          if (parsed.order) {
            setOrder(parsed.order);
            if (
              parsed.order.status === "delivered" ||
              parsed.order.status === "cancelled"
            ) {
              setStreamState("terminal");
              es?.close();
            }
          }
        } catch {
          // Ignore malformed frame
        }
      });

      es.onerror = () => {
        es?.close();
        if (!cancelled) {
          setStreamState("reconnecting");
          reconnectTimer = setTimeout(connect, 2_500);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      es?.close();
    };
  }, [order.id, order.status]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-ink-secondary">
              {order.orderNumber}
            </span>
            <span
              data-testid="live-order-status"
              className="rounded-full border border-accent-primary/30 bg-accent-primary/10 px-3 py-0.5 text-xs font-semibold text-accent-primary"
            >
              {ORDER_STATUS_LABELS[order.status] ?? order.status}
            </span>
            {streamState === "live" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-diet-veg/35 bg-diet-veg/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-diet-veg">
                <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                Live SSE stream
              </span>
            ) : streamState === "reconnecting" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-safety-warn/40 bg-safety-warn-bg px-2.5 py-0.5 font-mono text-[11px] font-medium text-safety-warn">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Reconnecting stream…
              </span>
            ) : null}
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
          <p className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-ink-secondary">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Estimated ~{order.estimatedMinutes} min · Placed{" "}
              {new Date(order.placedAt).toLocaleString()} · Simulated progression (no
              live courier GPS)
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
          <ol aria-live="polite" className="space-y-4">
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

      {/* Cancel & Demo Step Controls */}
      <OrderActions
        orderId={order.id}
        status={order.status}
        enableDemoControls={enableDemoControls}
      />
    </div>
  );
}
