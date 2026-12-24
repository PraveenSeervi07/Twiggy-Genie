import type { ConciergeSseEvent } from "@/server/ai/orchestrator";
import type { StepStatus, TaskPlanDto, TaskStepDto } from "@/server/ai/plan-coordinator";

const TERMINAL_STEP_STATUSES = new Set<StepStatus>([
  "completed",
  "blocked",
  "failed",
  "skipped",
]);

function mergeStep(existing: TaskStepDto, incoming: TaskStepDto): TaskStepDto {
  // Prevent stale out-of-order events from regressing a terminal step back to running/pending.
  if (
    TERMINAL_STEP_STATUSES.has(existing.status) &&
    !TERMINAL_STEP_STATUSES.has(incoming.status)
  ) {
    return existing;
  }
  return incoming;
}

export function applyPlanSseEvent(
  currentPlan: TaskPlanDto | undefined,
  event: ConciergeSseEvent,
): TaskPlanDto | undefined {
  if (event.type === "plan_created") {
    if (currentPlan && currentPlan.id === event.plan.id) {
      return currentPlan;
    }
    return {
      ...event.plan,
      steps: event.plan.steps.slice().sort((a, b) => a.stepIndex - b.stepIndex),
    };
  }

  if (event.type === "plan_step_update") {
    if (!currentPlan || currentPlan.id !== event.planId) {
      return currentPlan;
    }
    const exists = currentPlan.steps.some((s) => s.stepKey === event.step.stepKey);
    const nextSteps = exists
      ? currentPlan.steps.map((s) =>
          s.stepKey === event.step.stepKey ? mergeStep(s, event.step) : s,
        )
      : [...currentPlan.steps, event.step].sort((a, b) => a.stepIndex - b.stepIndex);

    return {
      ...currentPlan,
      currentStepIndex:
        event.step.status === "running"
          ? event.step.stepIndex
          : currentPlan.currentStepIndex,
      steps: nextSteps,
    };
  }

  if (event.type === "plan_completed") {
    return {
      ...event.plan,
      steps: event.plan.steps.slice().sort((a, b) => a.stepIndex - b.stepIndex),
    };
  }

  if (event.type === "done" && event.plan) {
    return {
      ...event.plan,
      steps: event.plan.steps.slice().sort((a, b) => a.stepIndex - b.stepIndex),
    };
  }

  return currentPlan;
}
