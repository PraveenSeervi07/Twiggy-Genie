"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Copy,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DIETARY_LABELS, formatInr } from "@/lib/domain/catalog";
import type {
  GroupOrderDetailDto,
  GroupPreviewDto,
} from "@/server/services/group-order-service";

export interface GroupDishOption {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  pricePaise: number;
  dietaryType: string;
  allergenConfidence: string;
}

export function GroupOrdersClient({
  currentUserId,
  initialGroups,
  dishOptions,
}: {
  currentUserId: string;
  initialGroups: GroupOrderDetailDto[];
  dishOptions: GroupDishOption[];
}) {
  const router = useRouter();
  const [groups, setGroups] = React.useState<GroupOrderDetailDto[]>(initialGroups);
  const [activeId, setActiveId] = React.useState<string | null>(
    initialGroups[0]?.id ?? null,
  );
  const [newTitle, setNewTitle] = React.useState("");
  const [joinToken, setJoinToken] = React.useState("");
  const [latestInviteToken, setLatestInviteToken] = React.useState<string | null>(
    null,
  );
  const [copied, setCopied] = React.useState(false);

  const [selectedDishId, setSelectedDishId] = React.useState(
    dishOptions[0]?.id ?? "",
  );
  const [quantity, setQuantity] = React.useState(1);
  const [ackUnknown, setAckUnknown] = React.useState(false);

  const [preview, setPreview] = React.useState<GroupPreviewDto | null>(null);
  const [hvToken, setHvToken] = React.useState<string | null>(null);
  const [hvAckChecked, setHvAckChecked] = React.useState(false);

  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const activeGroup = groups.find((g) => g.id === activeId) ?? groups[0] ?? null;

  async function refreshGroups(selectId?: string) {
    const res = await fetch("/api/v1/groups", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as {
      data?: { groups?: GroupOrderDetailDto[] };
    };
    if (json.data?.groups) {
      setGroups(json.data.groups);
      if (selectId) setActiveId(selectId);
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/v1/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), ttlHours: 24 }),
      });
      const json = (await res.json()) as {
        data?: { group: GroupOrderDetailDto; inviteToken: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to create group order.");
        return;
      }
      setNewTitle("");
      setLatestInviteToken(json.data.inviteToken);
      setPreview(null);
      setHvToken(null);
      await refreshGroups(json.data.group.id);
      setStatusMessage("Group order created. Share the invitation token with teammates.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!joinToken.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/v1/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteToken: joinToken.trim() }),
      });
      const json = (await res.json()) as {
        data?: { group: GroupOrderDetailDto };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to join group.");
        return;
      }
      setJoinToken("");
      setPreview(null);
      await refreshGroups(json.data.group.id);
      setStatusMessage(`Joined group "${json.data.group.title}".`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRotateOrRevoke(mode: "rotate" | "revoke") {
    if (!activeGroup) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/groups/${activeGroup.id}/invite`, {
        method: mode === "rotate" ? "POST" : "DELETE",
      });
      const json = (await res.json()) as {
        data?: { inviteToken?: string; inviteRevoked: boolean };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to update invite.");
        return;
      }
      setLatestInviteToken(json.data.inviteToken ?? null);
      await refreshGroups(activeGroup.id);
      setStatusMessage(
        mode === "revoke"
          ? "Invitation revoked. Existing members remain intact."
          : "Generated fresh invitation token; prior token invalidated.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGroup || !selectedDishId) return;
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/v1/groups/${activeGroup.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dishId: selectedDishId,
          quantity,
          acknowledgeUnknownAllergens: ackUnknown,
        }),
      });
      const json = (await res.json()) as {
        data?: { group: GroupOrderDetailDto };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to add dish to group.");
        return;
      }
      setPreview(null);
      setHvToken(null);
      await refreshGroups(activeGroup.id);
      setStatusMessage("Added your item to the group cart.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveItem(itemId: string) {
    if (!activeGroup) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/groups/${activeGroup.id}/items?itemId=${encodeURIComponent(itemId)}`,
        { method: "DELETE" },
      );
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to remove item.");
        return;
      }
      setPreview(null);
      setHvToken(null);
      await refreshGroups(activeGroup.id);
    } finally {
      setBusy(false);
    }
  }

  async function handlePreview() {
    if (!activeGroup) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/groups/${activeGroup.id}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acknowledgeUnknownAllergens: ackUnknown }),
      });
      const json = (await res.json()) as {
        data?: { preview: GroupPreviewDto };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Unable to preview group order.");
        return;
      }
      setPreview(json.data.preview);
      setHvToken(null);
      setHvAckChecked(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmHighValue() {
    if (!preview || !hvAckChecked) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/orders/confirm-high-value", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationId: preview.confirmationId,
          acknowledgedTotalPaise: preview.pricing.totalPaise,
        }),
      });
      const json = (await res.json()) as {
        data?: { confirmation?: { highValueConfirmationToken: string } };
        error?: { message?: string };
      };
      if (!res.ok || !json.data?.confirmation) {
        setError(json.error?.message ?? "High-value step-up failed.");
        return;
      }
      setHvToken(json.data.confirmation.highValueConfirmationToken);
    } finally {
      setBusy(false);
    }
  }

  async function handlePlaceGroupOrder() {
    if (!activeGroup || !preview) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/groups/${activeGroup.id}/place`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationId: preview.confirmationId,
          ...(hvToken ? { highValueConfirmationToken: hvToken } : {}),
        }),
      });
      const json = (await res.json()) as {
        data?: { order: { id: string } };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Group order placement failed.");
        return;
      }
      router.push(`/orders/${json.data.order.id}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const compatibleDishes = activeGroup?.restaurant
    ? dishOptions.filter((d) => d.restaurantId === activeGroup.restaurant!.id)
    : dishOptions;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Column: Create, Join, Active Group Switcher */}
      <div className="space-y-4 lg:col-span-4">
        <Card className="glass-panel">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-4 w-4 text-accent-primary" aria-hidden="true" />
              Create Shared Group Order
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateGroup} className="space-y-3">
              <Input
                label="Group table name"
                placeholder="e.g. Bengaluru Engineering Lunch"
                value={newTitle}
                maxLength={80}
                onChange={(e) => setNewTitle(e.target.value)}
                disabled={busy}
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="w-full"
                disabled={busy || !newTitle.trim()}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create Group &amp; Invite Token
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-4 w-4 text-accent-coral" aria-hidden="true" />
              Join via Invite Token
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleJoinGroup} className="space-y-3">
              <Input
                label="Invite token"
                placeholder="grp_..."
                value={joinToken}
                onChange={(e) => setJoinToken(e.target.value)}
                disabled={busy}
              />
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={busy || !joinToken.trim()}
              >
                Join Group Order
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-base">Your Groups ({groups.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {groups.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No group orders yet. Create one or join with a friend&apos;s token.
              </p>
            ) : (
              groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setActiveId(g.id);
                    setPreview(null);
                    setHvToken(null);
                    setError(null);
                  }}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition-colors ${
                    activeGroup?.id === g.id
                      ? "border-accent-primary/60 bg-accent-primary/12 text-ink-primary"
                      : "border-border-hairline bg-surface-canvas text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-primary">{g.title}</span>
                    <span className="font-mono text-[10px] uppercase">
                      {g.status}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px]">
                    {g.members.length} member(s) · {formatInr(g.pricing.totalPaise)}
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right Column: Active Group Dashboard */}
      <div className="space-y-5 lg:col-span-8">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-safety-block/35 bg-safety-block-bg p-3 text-xs text-safety-block"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="rounded-xl border border-accent-primary/35 bg-accent-primary/10 px-4 py-3 text-xs text-accent-primary"
          >
            {statusMessage}
          </div>
        ) : null}

        {latestInviteToken ? (
          <div className="glass-panel space-y-2 rounded-2xl border-accent-primary/40 p-4 text-xs">
            <p className="font-semibold text-accent-primary">
              One-time Group Invitation Token (share only with invited members):
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-hairline bg-surface-canvas px-3 py-2 font-mono text-ink-primary">
              <span className="break-all">{latestInviteToken}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard.writeText(latestInviteToken);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-diet-veg" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}

        {!activeGroup ? (
          <Card className="glass-card p-8 text-center text-sm text-ink-secondary">
            Select or create a group order on the left to coordinate dishes under
            shared dietary and allergen guardrails.
          </Card>
        ) : (
          <>
            <Card className="glass-panel">
              <CardContent className="space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-accent-primary">
                      {activeGroup.isHost ? "Host Control" : "Member View"} ·{" "}
                      {activeGroup.status.toUpperCase()}
                    </p>
                    <h2 className="font-display text-3xl font-medium text-ink-primary">
                      {activeGroup.title}
                    </h2>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {activeGroup.restaurant
                        ? `Locked kitchen: ${activeGroup.restaurant.name} (${activeGroup.restaurant.locality})`
                        : "No restaurant locked yet — the first added dish locks the group kitchen."}
                    </p>
                  </div>

                  {activeGroup.isHost && activeGroup.status === "open" ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void handleRotateOrRevoke("rotate")}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Rotate Invite
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy || !activeGroup.inviteActive}
                        onClick={() => void handleRotateOrRevoke("revoke")}
                      >
                        Revoke Invite
                      </Button>
                    </div>
                  ) : null}
                </div>

                {/* Collective Safety Banner */}
                <div className="rounded-xl border border-accent-primary/30 bg-surface-subtle/65 p-3.5 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-ink-primary">
                    <ShieldCheck className="h-4 w-4 text-accent-primary" aria-hidden="true" />
                    Collective Group Safety Enforcement ({activeGroup.members.length} participant
                    {activeGroup.members.length === 1 ? "" : "s"})
                  </p>
                  <p className="mt-1 text-ink-secondary">
                    Strictest Diet:{" "}
                    <strong className="text-ink-primary">
                      {DIETARY_LABELS[activeGroup.collectivePolicy.dietaryType]}
                    </strong>{" "}
                    · Combined Allergens Excluded:{" "}
                    <strong className="text-ink-primary">
                      {activeGroup.collectivePolicy.excludeAllergens.length > 0
                        ? activeGroup.collectivePolicy.excludeAllergens.join(", ")
                        : "None"}
                    </strong>
                  </p>
                </div>

                {/* Add Own Item Form */}
                {activeGroup.status === "open" ? (
                  <form
                    onSubmit={handleAddItem}
                    className="grid gap-3 rounded-xl border border-border-hairline bg-surface-canvas p-4 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="space-y-1 sm:col-span-7">
                      <label
                        htmlFor="group-dish-select"
                        className="block text-xs font-medium text-ink-primary"
                      >
                        Add a dish under your name
                      </label>
                      <select
                        id="group-dish-select"
                        value={selectedDishId}
                        onChange={(e) => setSelectedDishId(e.target.value)}
                        className="min-h-10 w-full rounded-xl border border-border-hairline bg-surface-subtle/80 px-3 text-xs text-ink-primary"
                      >
                        {compatibleDishes.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} · {d.restaurantName} ({formatInr(d.pricePaise)} ·{" "}
                            {d.dietaryType})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label
                        htmlFor="group-qty-input"
                        className="block text-xs font-medium text-ink-primary"
                      >
                        Qty
                      </label>
                      <input
                        id="group-qty-input"
                        type="number"
                        min={1}
                        max={20}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                        className="min-h-10 w-full rounded-xl border border-border-hairline bg-surface-subtle/80 px-3 font-mono text-xs text-ink-primary"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        className="w-full"
                        disabled={busy || !selectedDishId}
                      >
                        Add to my items
                      </Button>
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-ink-secondary sm:col-span-12">
                      <input
                        type="checkbox"
                        checked={ackUnknown}
                        onChange={(e) => setAckUnknown(e.target.checked)}
                        className="h-3.5 w-3.5 accent-accent-coral"
                      />
                      Acknowledge unknown-allergen dishes if selected
                    </label>
                  </form>
                ) : null}

                {/* Member Contributions Breakdown */}
                <div className="space-y-3">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-ink-secondary">
                    Individual Contributions
                  </h3>
                  {activeGroup.members.map((m) => (
                    <div
                      key={m.userId}
                      className="rounded-xl border border-border-hairline bg-surface-canvas p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-ink-primary">
                          {m.name} ({m.role}) ·{" "}
                          {DIETARY_LABELS[m.dietaryPreference]}
                          {m.allergenExclusions.length > 0
                            ? ` · No ${m.allergenExclusions.join(", ")}`
                            : ""}
                        </span>
                        <span className="font-mono font-semibold text-ink-primary">
                          {formatInr(m.memberSubtotalPaise)}
                        </span>
                      </div>

                      {m.items.length === 0 ? (
                        <p className="mt-1.5 text-ink-secondary">No items added yet.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {m.items.map((it) => (
                            <li
                              key={it.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-surface-subtle/45 px-2.5 py-1.5"
                            >
                              <span>
                                {it.quantity} × {it.dishName} ({formatInr(it.lineTotalPaise)})
                              </span>
                              {m.userId === currentUserId &&
                              activeGroup.status === "open" ? (
                                <button
                                  type="button"
                                  aria-label={`Remove ${it.dishName}`}
                                  onClick={() => void handleRemoveItem(it.id)}
                                  className="rounded p-1 text-ink-secondary hover:bg-safety-block-bg hover:text-safety-block"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>

                {/* Combined Total & Host Checkout */}
                <div className="space-y-3 rounded-xl border border-border-hairline bg-surface-subtle/50 p-4 text-xs">
                  <div className="flex justify-between text-ink-secondary">
                    <span>Combined Items Subtotal</span>
                    <span className="font-mono">{formatInr(activeGroup.pricing.subtotalPaise)}</span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>{activeGroup.pricing.taxLabel}</span>
                    <span className="font-mono">{formatInr(activeGroup.pricing.taxPaise)}</span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Packaging + Delivery</span>
                    <span className="font-mono">
                      {formatInr(
                        activeGroup.pricing.packagingFeePaise +
                          activeGroup.pricing.deliveryFeePaise,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border-hairline pt-2 text-sm font-semibold text-ink-primary">
                    <span>Group Total</span>
                    <span className="font-mono">{formatInr(activeGroup.pricing.totalPaise)}</span>
                  </div>

                  {activeGroup.orderId ? (
                    <Link
                      href={`/orders/${activeGroup.orderId}`}
                      className={buttonVariants({ variant: "primary", size: "sm" })}
                    >
                      View Live Group Order Tracking
                    </Link>
                  ) : activeGroup.isHost && activeGroup.pricing.subtotalPaise > 0 ? (
                    <div className="space-y-3 pt-2">
                      {!preview ? (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handlePreview()}
                        >
                          Generate Host Order Preview
                        </Button>
                      ) : (
                        <div className="space-y-3 rounded-xl border border-accent-primary/40 bg-surface-canvas p-3">
                          <p className="font-mono text-[11px] text-accent-primary">
                            Preview ready (expires{" "}
                            {new Date(preview.expiresAt).toLocaleTimeString()})
                          </p>
                          {preview.requiresHighValueConfirmation && !hvToken ? (
                            <div className="space-y-2 rounded-lg border border-accent-warm/40 bg-safety-warn-bg p-3 text-safety-warn">
                              <p className="flex items-center gap-1.5 font-semibold">
                                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                                Group total exceeds ₹2,000 — Host step-up required
                              </p>
                              <label className="flex items-center gap-2 text-xs">
                                <input
                                  type="checkbox"
                                  checked={hvAckChecked}
                                  onChange={(e) => setHvAckChecked(e.target.checked)}
                                />
                                I explicitly confirm placing this {formatInr(preview.pricing.totalPaise)} group order.
                              </label>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={!hvAckChecked || busy}
                                onClick={() => void handleConfirmHighValue()}
                              >
                                Complete High-Value Verification
                              </Button>
                            </div>
                          ) : null}

                          <Button
                            size="sm"
                            variant="primary"
                            disabled={
                              busy ||
                              (preview.requiresHighValueConfirmation && !hvToken)
                            }
                            onClick={() => void handlePlaceGroupOrder()}
                          >
                            Confirm &amp; Place Group Order (
                            {formatInr(preview.pricing.totalPaise)})
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
