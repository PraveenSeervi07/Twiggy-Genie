"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Check, Loader2, Plus, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DishSafetyStatus } from "@/server/services/safety-policy";

export interface AddToCartButtonProps {
  dishId: string;
  dishName: string;
  isRestaurantOpen: boolean;
  isAvailable: boolean;
  safetyStatus: DishSafetyStatus;
  safetyReasons: string[];
}

export function AddToCartButton({
  dishId,
  dishName,
  isRestaurantOpen,
  isAvailable,
  safetyStatus,
  safetyReasons,
}: AddToCartButtonProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [loading, setLoading] = React.useState(false);
  const [added, setAdded] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [needsReplaceConfirm, setNeedsReplaceConfirm] = React.useState(false);
  const [needsUnknownAck, setNeedsUnknownAck] = React.useState(false);

  if (!isRestaurantOpen) {
    return (
      <span className="rounded-full border border-border-hairline bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary">
        Kitchen closed
      </span>
    );
  }

  if (!isAvailable) {
    return (
      <span className="rounded-full border border-border-hairline bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary">
        Unavailable
      </span>
    );
  }

  if (
    safetyStatus === "blocked_dietary" ||
    safetyStatus === "blocked_allergen"
  ) {
    return (
      <span
        title={safetyReasons[0]}
        className="inline-flex items-center gap-1 rounded-full border border-safety-block/30 bg-safety-block-bg px-3 py-1.5 text-xs font-medium text-safety-block"
      >
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Blocked by profile</span>
      </span>
    );
  }

  async function submitAdd(options?: {
    replaceCartIfDifferentRestaurant?: boolean;
    acknowledgeUnknownAllergens?: boolean;
  }) {
    setLoading(true);
    setError(null);
    setAdded(false);

    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dishId,
          quantity: 1,
          replaceCartIfDifferentRestaurant:
            options?.replaceCartIfDifferentRestaurant ?? false,
          acknowledgeUnknownAllergens:
            options?.acknowledgeUnknownAllergens ?? false,
        }),
      });

      if (res.status === 401) {
        router.push(
          `/auth/sign-in?returnTo=${encodeURIComponent(pathname || "/discover")}`,
        );
        return;
      }

      const body = (await res.json().catch(() => ({}))) as {
        error?: { code?: string; message?: string };
      };

      if (!res.ok) {
        if (body.error?.code === "RESTAURANT_CONFLICT") {
          setNeedsReplaceConfirm(true);
          return;
        }
        if (body.error?.code === "UNKNOWN_ALLERGENS_UNACKNOWLEDGED") {
          setNeedsUnknownAck(true);
          return;
        }
        setError(body.error?.message ?? "Unable to add dish to cart.");
        return;
      }

      setNeedsReplaceConfirm(false);
      setNeedsUnknownAck(false);
      setAdded(true);
      router.refresh();
    } catch {
      setError("Network error adding item.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {needsReplaceConfirm ? (
        <div className="max-w-xs rounded-xl border border-accent-warm/40 bg-safety-warn-bg p-3 text-right text-xs text-safety-warn">
          <p className="font-medium">
            Your cart has items from another restaurant. Replace cart with{" "}
            {dishName}?
          </p>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={loading}
              onClick={() => setNeedsReplaceConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="warm"
              disabled={loading}
              onClick={() =>
                submitAdd({
                  replaceCartIfDifferentRestaurant: true,
                  acknowledgeUnknownAllergens:
                    safetyStatus === "needs_verification",
                })
              }
            >
              Replace cart
            </Button>
          </div>
        </div>
      ) : needsUnknownAck || safetyStatus === "needs_verification" ? (
        <div className="max-w-xs rounded-xl border border-accent-warm/40 bg-safety-warn-bg p-3 text-right text-xs text-safety-warn">
          <p className="flex items-center justify-end gap-1 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Unknown allergen status</span>
          </p>
          <p className="mt-1">
            Confirm you accept unverified allergen metadata to add {dishName}.
          </p>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              size="sm"
              variant="warm"
              disabled={loading}
              onClick={() =>
                submitAdd({ acknowledgeUnknownAllergens: true })
              }
            >
              {loading ? "Adding…" : "Acknowledge & add"}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          variant={added ? "secondary" : "primary"}
          disabled={loading}
          onClick={() => submitAdd()}
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Adding…</span>
            </>
          ) : added ? (
            <>
              <Check className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
              <span>Added</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add to cart</span>
            </>
          )}
        </Button>
      )}

      {error ? (
        <p role="alert" className="text-xs font-medium text-safety-block">
          {error}
        </p>
      ) : null}
    </div>
  );
}
