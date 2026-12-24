"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";

interface TimelineEvent {
  id: string;
  action: string;
  outcome: "allow" | "deny" | "error";
  channel: string;
  title: string;
  description: string;
  createdAt: string;
}

export function ActivityTimelinePanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/concierge/timeline", { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load activity timeline.");
      const data = (await res.json()) as { events: TimelineEvent[] };
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load timeline.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <section
      aria-label="Agent Activity Timeline"
      className="rounded-2xl border border-border-hairline bg-surface-card p-5 shadow-[0_1px_2px_rgba(26,24,21,0.04),0_10px_28px_-16px_rgba(18,44,34,0.12)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-sage text-surface-forest">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h3 className="font-display text-base font-medium text-ink-primary">
            Agent Activity Timeline
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh timeline"
          className="inline-flex items-center gap-1 rounded-full border border-border-hairline bg-surface-canvas px-2.5 py-1 font-mono text-[11px] text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-2 rounded-lg border border-safety-block/30 bg-safety-block-bg px-2.5 py-1.5 text-xs text-safety-block">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-3 text-xs text-ink-secondary">Loading recent activity…</p>
      ) : events.length === 0 ? (
        <p className="mt-3 text-xs text-ink-secondary">
          No agent activity recorded yet. Start a conversation to see plan and tool events.
        </p>
      ) : (
        <ol className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
          {events.map((ev) => {
            const isOk = ev.outcome === "allow";
            return (
              <li
                key={ev.id}
                className="flex items-start gap-2 rounded-xl border border-border-hairline bg-surface-canvas px-3 py-2 text-xs"
              >
                {isOk ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-diet-veg" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safety-block" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-primary">{ev.title}</span>
                    <time className="shrink-0 font-mono text-[10px] text-ink-secondary">
                      {new Date(ev.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-secondary">{ev.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
