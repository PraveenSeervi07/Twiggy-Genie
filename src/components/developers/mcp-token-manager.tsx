"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface McpTokenSummary {
  id: string;
  label: string;
  tokenPrefix: string;
  scopes: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function McpTokenManager({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [tokens, setTokens] = React.useState<McpTokenSummary[]>([]);
  const [loading, setLoading] = React.useState(isAuthenticated);
  const [creating, setCreating] = React.useState(false);
  const [label, setLabel] = React.useState("");
  const [newPlaintext, setNewPlaintext] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadTokens = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/mcp-tokens", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { tokens?: McpTokenSummary[] };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Unable to load MCP tokens.");
      }
      setTokens(json.data?.tokens ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tokens.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    setCreating(true);
    setError(null);
    setNewPlaintext(null);
    setCopied(false);

    try {
      const res = await fetch("/api/v1/mcp-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: label.trim(), ttlDays: 30 }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { token?: { rawToken: string } };
        error?: { message?: string };
      };
      if (!res.ok || !json.data?.token) {
        throw new Error(json.error?.message ?? "Could not generate MCP token.");
      }
      setNewPlaintext(json.data.token.rawToken);
      setLabel("");
      await loadTokens();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Token creation failed.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/v1/mcp-tokens?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        throw new Error(json.error?.message ?? "Could not revoke token.");
      }
      await loadTokens();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revocation failed.");
    }
  }

  async function handleCopy() {
    if (!newPlaintext || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    await navigator.clipboard.writeText(newPlaintext);
    setCopied(true);
  }

  if (!isAuthenticated) {
    return (
      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-accent-saffron">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Personal MCP Bearer Tokens
            </p>
            <h2 className="font-display text-2xl font-medium text-ink-primary">
              Sign in to generate and manage tokens
            </h2>
            <p className="max-w-xl text-sm text-ink-secondary">
              Bearer tokens are scoped to your authenticated user, stored strictly as
              SHA-256 hashes, and shown in plaintext only once at creation.
            </p>
          </div>
          <Link
            href="/auth/sign-in?returnTo=/developers"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            Sign in to manage tokens
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel space-y-6 rounded-3xl p-6 sm:p-8">
      <div className="space-y-1.5">
        <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-accent-saffron">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Personal MCP Bearer Tokens
        </p>
        <h2 className="font-display text-2xl font-medium text-ink-primary">
          Generate &amp; revoke client tokens
        </h2>
        <p className="text-sm text-ink-secondary">
          Tokens authenticate Streamable HTTP calls to <code>/api/mcp</code>. Only
          SHA-256 hashes are persisted; plaintext is revealed once below.
        </p>
      </div>

      <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="Token label"
            placeholder="e.g. Claude Desktop or Local Evaluator"
            maxLength={64}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            disabled={creating}
          />
        </div>
        <Button type="submit" variant="primary" size="md" disabled={creating || label.trim().length < 2}>
          {creating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Generating…</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Generate token</span>
            </>
          )}
        </Button>
      </form>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-safety-block/35 bg-safety-block-bg p-3 text-xs text-safety-block"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {newPlaintext ? (
        <div
          role="status"
          className="space-y-2 rounded-2xl border border-accent-primary/45 bg-accent-primary/10 p-4 text-xs"
        >
          <p className="font-semibold text-accent-primary">
            Copy your new MCP Bearer token now — it will not be shown again:
          </p>
          <div className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 font-mono text-ink-primary">
            <span className="break-all">{newPlaintext}</span>
            <Button size="sm" variant="secondary" onClick={handleCopy}>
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

      {loading ? (
        <p className="text-xs text-ink-secondary">Loading issued tokens…</p>
      ) : tokens.length === 0 ? (
        <p className="text-xs text-ink-secondary">
          No MCP Bearer tokens generated yet.
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline rounded-2xl border border-border-hairline bg-surface-card/70">
          {tokens.map((t) => {
            const isRevoked = Boolean(t.revokedAt);
            return (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ink-primary">{t.label}</span>
                    <span className="rounded bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-accent-saffron">
                      {t.tokenPrefix}…
                    </span>
                    {isRevoked ? (
                      <span className="rounded-full bg-safety-block-bg px-2 py-0.5 font-mono text-[10px] uppercase text-safety-block">
                        Revoked
                      </span>
                    ) : (
                      <span className="rounded-full bg-diet-veg/15 px-2 py-0.5 font-mono text-[10px] uppercase text-diet-veg">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-ink-secondary">
                    Created {new Date(t.createdAt).toLocaleDateString()}
                    {t.lastUsedAt
                      ? ` · Last used ${new Date(t.lastUsedAt).toLocaleDateString()}`
                      : " · Never used"}
                    {t.expiresAt
                      ? ` · Expires ${new Date(t.expiresAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>

                {!isRevoked ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleRevoke(t.id)}
                    aria-label={`Revoke ${t.label}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-safety-block" aria-hidden="true" />
                    <span className="text-safety-block">Revoke</span>
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
