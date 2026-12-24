"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Play, ShieldCheck, XCircle } from "lucide-react";
import { ActivityTimelinePanel } from "@/components/concierge/activity-timeline-panel";

interface EvalResultItem {
  id: string;
  evalCaseId: string;
  passed: boolean;
  score: number;
  summary: string;
  expectedSummary: string;
  actualSummary: string;
  failureExplanation: string | null;
  latencyMs: number;
}

interface EvalRunItem {
  id: string;
  mode: string;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  avgLatencyMs: number;
  passRate: number;
  startedAt: string;
  results: EvalResultItem[];
}

interface TrendInfo {
  trendAvailable: boolean;
  latestPassRate: number | null;
  deltaPercent: number | null;
  note: string;
}

export function ReliabilityDashboardClient() {
  const [runs, setRuns] = useState<EvalRunItem[]>([]);
  const [trend, setTrend] = useState<TrendInfo | null>(null);
  const [casesCount, setCasesCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/evals", { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load evaluation runs.");
      const data = (await res.json()) as {
        casesCount: number;
        runs: EvalRunItem[];
        trend: TrendInfo;
      };
      setCasesCount(data.casesCount);
      setRuns(data.runs);
      setTrend(data.trend);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reliability data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRunSuite() {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/evals", { method: "POST" });
      if (!res.ok) throw new Error("Evaluation run failed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run evaluation suite.");
    } finally {
      setRunning(false);
    }
  }

  const latest = runs[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Evaluation Suite Header & Runner */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-ink-primary">
              Deterministic Evaluation Suite
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {casesCount} deterministic checks covering recommendation relevance, dietary/allergen
              enforcement, missing metadata handling, DAG planning, and tool authorization.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunSuite()}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent-coral px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-terracotta disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {running ? "Running suite…" : "Run Evaluation Suite"}
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-lg border border-safety-block/30 bg-safety-block-bg px-3 py-2 text-xs text-safety-block">
            {error}
          </p>
        ) : null}

        {trend ? (
          <div className="mt-4 rounded-xl border border-border-hairline bg-surface-subtle px-4 py-3 text-xs text-ink-secondary">
            <strong className="text-ink-primary">Reliability Trend:</strong> {trend.note}
            {trend.trendAvailable && trend.deltaPercent !== null ? (
              <span className="ml-2 font-mono font-semibold text-ink-primary">
                ({trend.deltaPercent >= 0 ? `+${trend.deltaPercent}%` : `${trend.deltaPercent}%`})
              </span>
            ) : null}
          </div>
        ) : null}

        {loading ? (
          <p className="mt-4 text-sm text-ink-secondary">Loading evaluation history…</p>
        ) : !latest ? (
          <p className="mt-4 text-sm text-ink-secondary">
            No evaluation runs recorded yet. Click &ldquo;Run Evaluation Suite&rdquo; above to
            execute all deterministic checks.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border-hairline bg-surface-aubergine p-4 text-surface-canvas">
                <p className="font-mono text-[10px] uppercase tracking-wider text-accent-mauve">
                  Pass Rate
                </p>
                <p className="mt-1 font-display text-2xl font-medium text-accent-saffron">
                  {latest.passRate}%
                </p>
              </div>
              <div className="rounded-xl border border-border-hairline bg-surface-canvas p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                  Verified Cases
                </p>
                <p className="mt-1 font-display text-2xl font-medium text-ink-primary">
                  {latest.passedCases}/{latest.totalCases}
                </p>
              </div>
              <div className="rounded-xl border border-border-hairline bg-surface-canvas p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                  Avg Latency
                </p>
                <p className="mt-1 font-display text-2xl font-medium text-ink-primary">
                  {latest.avgLatencyMs}ms
                </p>
              </div>
            </div>

            <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline">
              {latest.results.map((r) => (
                <div key={r.id} className="flex items-start gap-3 p-3.5 text-xs">
                  {r.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-diet-veg" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-safety-block" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-primary">{r.summary}</span>
                      <span className="font-mono text-[11px] text-ink-secondary">
                        {r.score}/100 · {r.latencyMs}ms
                      </span>
                    </div>
                    <p className="mt-0.5 text-ink-secondary">
                      <strong>Expected:</strong> {r.expectedSummary}
                    </p>
                    <p className="text-ink-secondary">
                      <strong>Actual:</strong> {r.actualSummary}
                    </p>
                    {r.failureExplanation ? (
                      <p className="mt-1 text-safety-block">{r.failureExplanation}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Deterministic Rules vs AI Explanations */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent-primary" />
            <h2 className="font-display text-xl font-medium text-ink-primary">
              Deterministic Guardrails vs AI
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs text-ink-secondary">
            <li>
              <strong className="text-ink-primary">Safety &amp; Allergens:</strong> Enforced
              deterministically by server-side policy (`jain &gt; veg &gt; eggetarian &gt;
              non_veg`). AI cannot override or relax constraints.
            </li>
            <li>
              <strong className="text-ink-primary">Smart Meal Match (0–100):</strong> Computed
              deterministically from grounded price, rating, prep time, signature status, and
              dietary fit.
            </li>
            <li>
              <strong className="text-ink-primary">Food Transparency Score:</strong> Measures
              metadata completeness only (ingredients, allergen declaration, allium, prep time).
              Never a safety or allergen-free guarantee.
            </li>
            <li>
              <strong className="text-ink-primary">Order Confirmation:</strong> Single-use
              confirmation IDs and &gt;₹2,000 step-up verification remain human-only.
            </li>
          </ul>
        </div>

        <ActivityTimelinePanel />
      </section>
    </div>
  );
}
