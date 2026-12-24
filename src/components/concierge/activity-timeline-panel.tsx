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

export function ActivityTimelinePanel() {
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
  }, [load]);

  return (
    <section
      aria-label="Agent Activity Timeline"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-amber-700" />
          <h3 className="text-sm font-semibold text-stone-900">Agent Activity Timeline</h3>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh timeline"
          className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2 py-1 text-xs text-stone-700 hover:bg-stone-50"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-2 rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-3 text-xs text-stone-500">Loading recent activity…</p>
      ) : events.length === 0 ? (
        <p className="mt-3 text-xs text-stone-500">
          No agent activity recorded yet. Start a conversation to see plan and tool events.
        </p>
      ) : (
        <ol className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
          {events.map((ev) => {
            const isOk = ev.outcome === "allow";
            return (
              <li
                key={ev.id}
                className="flex items-start gap-2 rounded-md border border-stone-100 bg-stone-50 px-2.5 py-2 text-xs"
              >
                {isOk ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-stone-900">{ev.title}</span>
                    <time className="shrink-0 text-[10px] text-stone-500">
                      {new Date(ev.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-600">{ev.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
