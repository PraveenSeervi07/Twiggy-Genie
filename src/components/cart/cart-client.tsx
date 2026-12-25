"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatInr } from "@/lib/domain/catalog";
import type { CartDto } from "@/server/services/cart-service";
import type { OrderPreviewDto } from "@/server/services/order-service";
import {
  AllergenConfidenceBadge,
  DietaryBadge,
} from "@/components/catalog/safety-badges";

export function CartClient({ initialCart }: { initialCart: CartDto }) {
  const router = useRouter();
  const [cart, setCart] = React.useState<CartDto>(initialCart);
  const [preview, setPreview] = React.useState<OrderPreviewDto | null>(null);
  const [highValueToken, setHighValueToken] = React.useState<string | null>(null);
  const [highValueAckChecked, setHighValueAckChecked] = React.useState(false);
  const [unknownAckChecked, setUnknownAckChecked] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!preview) {
      setSecondsLeft(null);
      return;
    }
    const updateRemaining = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(preview.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [preview]);

  const resetPreview = () => {
    setPreview(null);
    setHighValueToken(null);
    setHighValueAckChecked(false);
  };

  async function mutateCart(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { cart?: CartDto };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to update cart.");
        return;
      }
      if (json.data?.cart) {
        setCart(json.data.cart);
        resetPreview();
        router.refresh();
      }
    } catch {
      setError("Network error updating cart.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGeneratePreview() {
    setBusy(true);
    setError(null);
    setHighValueToken(null);
    setHighValueAckChecked(false);

    try {
      const res = await fetch("/api/v1/orders/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acknowledgeUnknownAllergens: unknownAckChecked,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { preview?: OrderPreviewDto };
        error?: { message?: string };
      };
      if (!res.ok || !json.data?.preview) {
        setError(json.error?.message ?? "Unable to generate order preview.");
        return;
      }
      setPreview(json.data.preview);
    } catch {
      setError("Network error generating preview.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmHighValue() {
    if (!preview) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/orders/confirm-high-value", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationId: preview.confirmationId,
          acknowledgedTotalPaise: preview.pricing.totalPaise,
          confirmed: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: {
          confirmation?: { highValueConfirmationToken: string };
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data?.confirmation) {
        setError(
          json.error?.message ?? "Unable to verify high-value confirmation.",
        );
        return;
      }
      setHighValueToken(json.data.confirmation.highValueConfirmationToken);
    } catch {
      setError("Network error confirming high-value order.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePlaceOrder() {
    if (!preview) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationId: preview.confirmationId,
          ...(highValueToken ? { highValueConfirmationToken: highValueToken } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { order?: { id: string } };
        error?: { message?: string };
      };
      if (!res.ok || !json.data?.order) {
        setError(json.error?.message ?? "Unable to place order.");
        return;
      }
      router.push(`/orders/${json.data.order.id}`);
      router.refresh();
    } catch {
      setError("Network error placing order.");
    } finally {
      setBusy(false);
    }
  }

  if (!cart.restaurant || cart.items.length === 0) {
    return (
      <Card className="p-10 text-center">
        <ShoppingBag className="mx-auto h-9 w-9 text-ink-secondary/60" aria-hidden="true" />
        <h2 className="mt-4 font-display text-2xl font-medium text-ink-primary">
          Your cart is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
          Explore curated restaurants across six cities and add safe dishes to
          preview an itemized ledger before confirming any order.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/discover"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            Discover dishes
          </Link>
          <Link
            href="/orders"
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            View past orders
          </Link>
        </div>
      </Card>
    );
  }

  const previewExpired = secondsLeft !== null && secondsLeft <= 0;
  const canPlaceOrder =
    Boolean(preview) &&
    !previewExpired &&
    (!preview?.requiresHighValueConfirmation || Boolean(highValueToken));

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left column: Items */}
      <div className="space-y-4 lg:col-span-7">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border-hairline">
            <div>
              <CardDescription className="font-mono text-xs uppercase tracking-wider">
                {cart.restaurant.locality} · {cart.restaurant.city}
              </CardDescription>
              <CardTitle className="mt-1">
                <Link
                  href={`/restaurants/${cart.restaurant.slug}`}
                  className="hover:text-accent-coral"
                >
                  {cart.restaurant.name}
                </Link>
              </CardTitle>
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => mutateCart("/api/v1/cart", "DELETE")}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear cart</span>
            </Button>
          </CardHeader>

          <CardContent className="divide-y divide-border-hairline p-0">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <DietaryBadge type={item.dietaryType} />
                    <AllergenConfidenceBadge confidence={item.allergenConfidence} />
                  </div>
                  <p className="font-display text-lg font-medium text-ink-primary">
                    {item.name}
                  </p>
                  <p className="font-mono text-xs text-ink-secondary">
                    {formatInr(item.unitPricePaise)} each
                  </p>
                  {item.safety.status === "blocked_dietary" ||
                  item.safety.status === "blocked_allergen" ? (
                    <p className="flex items-center gap-1 text-xs font-medium text-safety-block">
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.safety.reasons[0]}</span>
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-full border border-border-hairline bg-surface-canvas">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      disabled={busy}
                      onClick={() =>
                        item.quantity <= 1
                          ? mutateCart(`/api/v1/cart/items/${item.id}`, "DELETE")
                          : mutateCart(`/api/v1/cart/items/${item.id}`, "PATCH", {
                              quantity: item.quantity - 1,
                            })
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-l-full text-ink-primary hover:bg-surface-subtle disabled:opacity-50"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-8 text-center font-mono text-sm font-medium text-ink-primary">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      disabled={busy || item.quantity >= 20}
                      onClick={() =>
                        mutateCart(`/api/v1/cart/items/${item.id}`, "PATCH", {
                          quantity: item.quantity + 1,
                        })
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-r-full text-ink-primary hover:bg-surface-subtle disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <span className="min-w-20 text-right font-mono text-base font-semibold text-ink-primary">
                    {formatInr(item.lineTotalPaise)}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Right column: Ledger & Confirmation Gate */}
      <div className="space-y-4 lg:col-span-5">
        <Card className="glass-panel">
          <CardHeader>
            <CardTitle>Order Ledger &amp; Confirmation</CardTitle>
            <CardDescription>
              All totals are calculated server-side in integer paise. Order
              placement requires a fresh single-use confirmation ID.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-safety-block/30 bg-safety-block-bg p-3 text-xs text-safety-block"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            {cart.hasUnsafeItems ? (
              <div
                role="alert"
                className="rounded-xl border border-safety-block/35 bg-safety-block-bg p-3.5 text-xs text-safety-block"
              >
                <p className="flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Blocked by your dietary or allergen profile</span>
                </p>
                <p className="mt-1">
                  One or more cart items violate your active safety rules.
                  Remove the flagged item or update your{" "}
                  <Link href="/preferences" className="underline">
                    Preferences
                  </Link>{" "}
                  before generating an order preview.
                </p>
              </div>
            ) : null}

            <dl className="space-y-2 border-y border-border-hairline py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Item subtotal</dt>
                <dd className="font-mono text-ink-primary">
                  {formatInr(cart.pricing.subtotalPaise)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">{cart.pricing.taxLabel}</dt>
                <dd className="font-mono text-ink-primary">
                  {formatInr(cart.pricing.taxPaise)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Packaging fee</dt>
                <dd className="font-mono text-ink-primary">
                  {formatInr(cart.pricing.packagingFeePaise)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Delivery fee</dt>
                <dd className="font-mono text-ink-primary">
                  {formatInr(cart.pricing.deliveryFeePaise)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border-hairline pt-2 text-base font-semibold">
                <dt className="text-ink-primary">Total</dt>
                <dd className="font-mono text-ink-primary">
                  {formatInr(cart.pricing.totalPaise)}
                </dd>
              </div>
            </dl>

            {cart.pricing.requiresHighValueConfirmation ? (
              <div className="rounded-xl border border-accent-warm/40 bg-safety-warn-bg p-3.5 text-xs text-safety-warn">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>High-Value Order (&gt; ₹2,000)</span>
                </p>
                <p className="mt-1">
                  Orders strictly above ₹2,000 require a separate explicit step-up
                  confirmation after previewing.
                </p>
              </div>
            ) : null}

            {cart.unknownAllergenCount > 0 ? (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-accent-warm/30 bg-safety-warn-bg/60 p-3 text-xs text-safety-warn">
                <input
                  type="checkbox"
                  checked={unknownAckChecked}
                  onChange={(e) => {
                    setUnknownAckChecked(e.target.checked);
                    resetPreview();
                  }}
                  className="mt-0.5 h-4 w-4 accent-accent-warm"
                />
                <span>
                  I acknowledge {cart.unknownAllergenCount} dish(es) in my cart
                  have unknown allergen metadata.
                </span>
              </label>
            ) : null}

            <Button
              variant={preview ? "secondary" : "primary"}
              size="lg"
              disabled={busy || cart.hasUnsafeItems}
              onClick={handleGeneratePreview}
              className="w-full"
            >
              {busy && !preview ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Generating preview…</span>
                </>
              ) : preview ? (
                "Regenerate preview"
              ) : (
                "Generate order preview"
              )}
            </Button>

            {preview ? (
              <div className="space-y-4 rounded-xl border border-accent-saffron/35 bg-surface-canvas p-4">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      previewExpired ? "text-safety-block" : "text-accent-saffron"
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {previewExpired
                        ? "Preview expired — regenerate above"
                        : "Preview active (10m TTL)"}
                    </span>
                  </span>
                  <span className="font-mono text-ink-secondary">
                    {secondsLeft !== null
                      ? previewExpired
                        ? "00:00"
                        : `${formatCountdown(secondsLeft)} left`
                      : new Date(preview.expiresAt).toLocaleTimeString()}
                  </span>
                </div>

                {preview.requiresHighValueConfirmation ? (
                  <div className="space-y-3 rounded-xl border border-accent-warm/40 bg-safety-warn-bg p-3.5 text-xs text-safety-warn">
                    {highValueToken ? (
                      <p className="flex items-center gap-1.5 font-semibold text-accent-primary">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          High-value step-up verified for{" "}
                          {formatInr(preview.pricing.totalPaise)}.
                        </span>
                      </p>
                    ) : (
                      <>
                        <p className="font-semibold">
                          Step-Up Required: Confirm {formatInr(preview.pricing.totalPaise)}
                        </p>
                        <label className="flex cursor-pointer items-start gap-2">
                          <input
                            type="checkbox"
                            checked={highValueAckChecked}
                            onChange={(e) => setHighValueAckChecked(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-accent-warm"
                          />
                          <span>
                            I explicitly approve placing this order above ₹2,000 for{" "}
                            <strong className="font-mono">
                              {formatInr(preview.pricing.totalPaise)}
                            </strong>
                            .
                          </span>
                        </label>
                        <Button
                          size="sm"
                          variant="warm"
                          disabled={busy || !highValueAckChecked}
                          onClick={handleConfirmHighValue}
                          className="w-full"
                        >
                          Verify high-value amount
                        </Button>
                      </>
                    )}
                  </div>
                ) : null}

                <Button
                  variant="primary"
                  size="lg"
                  disabled={busy || !canPlaceOrder}
                  onClick={handlePlaceOrder}
                  className="w-full"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Placing order…</span>
                    </>
                  ) : (
                    `Confirm & place order (${formatInr(preview.pricing.totalPaise)})`
                  )}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
