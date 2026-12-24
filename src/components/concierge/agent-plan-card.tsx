"use client";

import * as React from "react";
import {
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  ShieldAlert,
  SkipForward,
  XCircle,
} from "lucide-react";
import type { PlanStatus, StepStatus, TaskPlanDto } from "@/server/ai/plan-coordinator";

const PLAN_STATUS_META: Record<
  PlanStatus,
  { label: string; badgeClass: string }
> = {
  planning: {
    label: "Planning",
    badgeClass: "border-border-hairline bg-surface-subtle text-ink-secondary",
  },
  executing: {
    label: "Executing",
    badgeClass: "border-accent-primary/30 bg-accent-primary/10 text-accent-primary",
  },
  completed: {
    label: "Completed",
    badgeClass: "border-diet-veg/30 bg-diet-veg/10 text-diet-veg",
  },
  halted_for_user: {
    label: "Awaiting confirmation",
    badgeClass: "border-accent-warm/35 bg-safety-warn-bg text-safety-warn",
  },
  partial: {
    label: "Partially completed",
    badgeClass: "border-accent-warm/35 bg-safety-warn-bg text-safety-warn",
  },
  failed: {
    label: "Failed",
    badgeClass: "border-safety-block/30 bg-safety-block-bg text-safety-block",
  },
};

function StepIcon({ status }: { status: StepStatus }) {
  switch (status) {
    case "running":
      return (
        <Loader2
          className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-accent-primary"
          aria-hidden="true"
        />
      );
    case "completed":
      return (
        <CheckCircle2
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-diet-veg"
          aria-hidden="true"
        />
      );
    case "blocked":
      return (
        <ShieldAlert
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safety-block"
          aria-hidden="true"
        />
      );
    case "failed":
      return (
        <XCircle
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safety-block"
          aria-hidden="true"
        />
      );
    case "skipped":
      return (
        <SkipForward
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-secondary/70"
          aria-hidden="true"
        />
      );
    case "ready":
      return (
        <Clock
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-warm"
          aria-hidden="true"
        />
      );
    default:
      return (
        <Circle
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-secondary/50"
          aria-hidden="true"
        />
      );
  }
}

export function AgentPlanCard({ plan }: { plan: TaskPlanDto }) {
  const total = plan.steps.length;
  const doneCount = plan.steps.filter((s) => s.status === "completed").length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const meta = PLAN_STATUS_META[plan.status] ?? PLAN_STATUS_META.executing;

  return (
    <section
      aria-label="Agent Plan Progress"
      className="mt-3 rounded-xl border border-border-hairline bg-surface-canvas p-3.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-primary">
            Agent Plan
          </span>
          <span className="font-mono text-[11px] text-ink-secondary">
            {doneCount}/{total} steps
          </span>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {/* Progress bar (respects prefers-reduced-motion via global CSS) */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Plan step completion"
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle"
      >
        <div
          style={{ width: `${pct}%` }}
          className="h-full rounded-full bg-accent-primary transition-[width] duration-300 ease-out"
        />
      </div>

      <ol className="mt-3 space-y-2">
        {plan.steps.map((step) => (
          <li
            key={step.stepKey}
            className="flex items-start gap-2 rounded-lg border border-border-hairline/70 bg-surface-card px-2.5 py-2"
          >
            <StepIcon status={step.status} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-medium text-ink-primary">{step.title}</span>
                <div className="flex items-center gap-1.5">
                  {step.replayed ? (
                    <span className="rounded bg-safety-warn-bg px-1.5 py-0.5 font-mono text-[10px] text-safety-warn">
                      replayed
                    </span>
                  ) : null}
                  {step.toolName ? (
                    <span className="font-mono text-[10px] text-ink-secondary">
                      {step.toolName}
                    </span>
                  ) : null}
                </div>
              </div>
              {step.resultSummary ? (
                <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                  {step.resultSummary}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
