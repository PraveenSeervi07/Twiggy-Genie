"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ShieldCheck,
  ShoppingBag,
  Star,
} from "lucide-react";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import {
  AllergenConfidenceBadge,
  DietaryBadge,
} from "@/components/catalog/safety-badges";
import { buttonVariants } from "@/components/ui/button";
import { formatInr } from "@/lib/domain/catalog";
import type { ConciergeCard } from "@/server/ai/orchestrator";
import type { CartDto } from "@/server/services/cart-service";
import type {
  RestaurantMenuResult,
  RestaurantSearchResult,
} from "@/server/services/catalog-service";
import type { OrderDto, OrderPreviewDto } from "@/server/services/order-service";
import type { RecommendationResult } from "@/server/services/recommendation-service";

export function ConciergeCardView({ card }: { card: ConciergeCard }) {
  if (card.kind === "recommendations") {
    const rec = card.data as RecommendationResult;
    if (!rec.items || rec.items.length === 0) return null;

    return (
      <div className="space-y-3 pt-2">
        <div className="grid gap-3 sm:grid-cols-2">
          {rec.items.map((item) => (
            <div
              key={item.dishId}
              className="flex flex-col gap-2.5 rounded-xl border border-border-hairline bg-surface-canvas p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <DietaryBadge type={item.dietaryType} />
                  <AllergenConfidenceBadge confidence={item.allergenConfidence} />
                </div>
                <span className="rounded-full bg-accent-primary px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--theme-on-accent)]">
                  {item.matchScore}/100
                </span>
              </div>

              <div>
                <Link
                  href={`/restaurants/${item.restaurant.slug}`}
                  className="font-display text-base font-medium text-ink-primary hover:text-accent-primary"
                >
                  {item.dishName}
                </Link>
                <p className="text-xs text-ink-secondary">
                  {item.restaurant.name} · {item.restaurant.locality}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-ink-secondary">
                <span className="font-semibold text-ink-primary">
                  {formatInr(item.pricePaise)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  ~{item.prepMinutes}m
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3 w-3 fill-accent-warm text-accent-warm" aria-hidden="true" />
                  {item.restaurant.rating.toFixed(1)}
                </span>
              </div>

              {item.reasons.length > 0 ? (
                <ul className="space-y-0.5 text-[11px] leading-snug text-ink-secondary">
                  {item.reasons.slice(0, 3).map((reason, idx) => (
                    <li key={idx}>• {reason}</li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border-hairline pt-2">
                <Link
                  href={`/restaurants/${item.restaurant.slug}`}
                  className="text-xs font-medium text-accent-primary hover:underline"
                >
                  View menu
                </Link>
                <AddToCartButton
                  dishId={item.dishId}
                  dishName={item.dishName}
                  isRestaurantOpen={item.restaurant.isOpen}
                  isAvailable={item.isAvailable}
                  safetyStatus={item.safety.status}
                  safetyReasons={item.safety.reasons}
                />
              </div>
            </div>
          ))}
        </div>

        {rec.needsVerificationItems && rec.needsVerificationItems.length > 0 ? (
          <div className="rounded-xl border border-accent-warm/30 bg-safety-warn-bg/60 p-3 text-xs text-safety-warn">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {rec.needsVerificationItems.length} dish(es) need allergen
                verification
              </span>
            </p>
            <p className="mt-0.5">
              Excluded from Safe Matches because allergen metadata is unknown.
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  if (card.kind === "restaurants") {
    const res = card.data as RestaurantSearchResult;
    if (!res.items || res.items.length === 0) return null;

    return (
      <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
        {res.items.map((r) => (
          <Link
            key={r.id}
            href={`/restaurants/${r.slug}`}
            className="flex flex-col gap-1.5 rounded-xl border border-border-hairline bg-surface-canvas p-3.5 transition-colors hover:border-accent-primary/40"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-display text-base font-medium text-ink-primary">
                {r.name}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-ink-primary">
                <Star className="h-3 w-3 fill-accent-warm text-accent-warm" aria-hidden="true" />
                {r.rating.toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              {r.locality} · {r.safeDishCount} safe dish(es)
              {r.minSafePricePaise !== null
                ? ` · from ${formatInr(r.minSafePricePaise)}`
                : ""}
            </p>
          </Link>
        ))}
      </div>
    );
  }

  if (card.kind === "menu") {
    const menu = card.data as RestaurantMenuResult;
    if (!menu.restaurant) return null;
    return (
      <div className="mt-2 space-y-3 rounded-xl border border-border-hairline bg-surface-canvas p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-accent-primary">
              Verified Safe Menu · {menu.restaurant.locality}
            </p>
            <Link
              href={`/restaurants/${menu.restaurant.slug}`}
              className="font-display text-lg font-medium text-ink-primary hover:text-accent-primary"
            >
              {menu.restaurant.name}
            </Link>
          </div>
          <span className="font-mono text-xs text-ink-secondary">
            {menu.safeDishes.length} safe · {menu.restrictedCount} filtered
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {menu.safeDishes.slice(0, 6).map((dish) => (
            <div
              key={dish.id}
              className="flex flex-col justify-between gap-2 rounded-lg border border-border-hairline bg-surface-card p-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink-primary">{dish.name}</span>
                  <span className="font-mono font-semibold text-ink-primary">
                    {formatInr(dish.pricePaise)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <DietaryBadge type={dish.dietaryType} />
                  <AllergenConfidenceBadge confidence={dish.allergenConfidence} />
                </div>
              </div>
              <AddToCartButton
                dishId={dish.id}
                dishName={dish.name}
                isRestaurantOpen={menu.restaurant.isOpen}
                isAvailable={true}
                safetyStatus={dish.safety.status}
                safetyReasons={dish.safety.reasons}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (card.kind === "cart") {
    const cart = card.data as CartDto;
    return (
      <div className="mt-2 rounded-xl border border-border-hairline bg-surface-canvas p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span className="font-medium text-ink-primary">
              {cart.restaurant
                ? `${cart.restaurant.name} · ${cart.itemCount} item(s)`
                : "Empty cart"}
            </span>
          </div>
          <span className="font-mono font-semibold text-ink-primary">
            {formatInr(cart.pricing.totalPaise)}
          </span>
        </div>
        {cart.itemCount > 0 ? (
          <div className="mt-3 flex justify-end">
            <Link
              href="/cart"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <span>Open cart ledger</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : null}
      </div>
    );
  }

  if (card.kind === "order_preview") {
    const preview = card.data as OrderPreviewDto;
    return (
      <div className="mt-2 space-y-3 rounded-xl border border-accent-primary/35 bg-surface-canvas p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-accent-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Order Preview ({preview.restaurant.name})</span>
          </span>
          <span className="font-mono text-base font-semibold text-ink-primary">
            {formatInr(preview.pricing.totalPaise)}
          </span>
        </div>
        <p className="text-xs text-ink-secondary">
          Expires {new Date(preview.expiresAt).toLocaleTimeString()} · Includes{" "}
          {preview.pricing.taxLabel}, packaging, and delivery.
        </p>
        {preview.requiresHighValueConfirmation ? (
          <p className="rounded-lg border border-accent-warm/40 bg-safety-warn-bg px-3 py-2 text-xs font-medium text-safety-warn">
            Above ₹2,000: human-only step-up verification is required directly in
            /cart before placement.
          </p>
        ) : null}
        <Link
          href="/cart"
          className={buttonVariants({ variant: "primary", size: "sm" })}
        >
          <span>Review &amp; confirm in /cart</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (card.kind === "order_status") {
    const order = card.data as OrderDto;
    return (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface-canvas p-4 text-sm">
        <div>
          <p className="font-mono text-xs font-semibold text-ink-secondary">
            {order.orderNumber}
          </p>
          <p className="font-display text-lg font-medium text-ink-primary">
            {order.restaurant.name}
          </p>
          <p className="text-xs text-ink-secondary">
            Status: {order.status.replaceAll("_", " ")} ·{" "}
            {formatInr(order.totalPaise)}
          </p>
        </div>
        <Link
          href={`/orders/${order.id}`}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Track order
        </Link>
      </div>
    );
  }

  return null;
}
