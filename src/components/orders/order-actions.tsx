"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canCancelOrder, getNextDemoStatus } from "@/lib/domain/orders";

export function OrderActions({
  orderId,
  status,
  enableDemoControls,
}: {
  orderId: string;
  status: string;
  enableDemoControls: boolean;
}) {
  const router = useRouter();
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cancellable = canCancelOrder(status);
  const nextDemoStatus = enableDemoControls ? getNextDemoStatus(status) : null;

  async function handleCancel() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reason.trim() ? { reason: reason.trim() } : {}),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to cancel order.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error cancelling order.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdvanceDemo() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/advance-demo`, {
        method: "POST",
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to advance status.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error advancing status.");
    } finally {
      setBusy(false);
    }
  }

  if (!cancellable && !nextDemoStatus) {
    return null;
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border-hairline bg-surface-card p-5">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-safety-block/30 bg-safety-block-bg p-3 text-xs text-safety-block"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {cancellable ? (
        <div className="space-y-3">
          <Input
            label="Cancellation reason (optional)"
            placeholder="e.g. Need to adjust delivery time"
            maxLength={250}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy}
          />
          <Button
            variant="destructive"
            size="md"
            disabled={busy}
            onClick={handleCancel}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Cancel order</span>
          </Button>
        </div>
      ) : null}

      {nextDemoStatus ? (
        <div className="border-t border-border-hairline pt-4">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
            Simulated lifecycle demo control
          </p>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={handleAdvanceDemo}
          >
            <span>Advance to {nextDemoStatus.replaceAll("_", " ")}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
