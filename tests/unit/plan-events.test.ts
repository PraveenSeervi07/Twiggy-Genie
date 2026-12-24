import { describe, expect, it } from "vitest";
import { applyPlanSseEvent } from "@/lib/concierge/plan-events";
import type { TaskPlanDto } from "@/server/ai/plan-coordinator";

function makePlan(overrides?: Partial<TaskPlanDto>): TaskPlanDto {
  return {
    id: "plan_1",
    conversationId: "conv_1",
    goalSummary: "Find veg dinner and preview",
    mode: "local_fallback",
    status: "executing",
    currentStepIndex: 0,
    replanCount: 0,
    failureReason: null,
    createdAt: "2026-12-24T12:00:00.000Z",
    completedAt: null,
    steps: [
      {
        id: "st_1",
        stepIndex: 0,
        stepKey: "discover_dishes",
        title: "Discover safe dishes",
        toolName: "recommend_dishes",
        dependsOn: [],
        status: "ready",
        resultSummary: null,
        errorCode: null,
        replayed: false,
        startedAt: null,
        completedAt: null,
      },
      {
        id: "st_2",
        stepIndex: 1,
        stepKey: "prepare_preview",
        title: "Generate preview",
        toolName: "preview_order",
        dependsOn: ["discover_dishes"],
        status: "pending",
        resultSummary: null,
        errorCode: null,
        replayed: false,
        startedAt: null,
        completedAt: null,
      },
    ],
    ...overrides,
  };
}

describe("applyPlanSseEvent unit tests", () => {
  it("handles plan_created and ignores duplicate plan_created for the same planId", () => {
    const initial = makePlan();
    const created = applyPlanSseEvent(undefined, { type: "plan_created", plan: initial });
    expect(created?.id).toBe("plan_1");
    expect(created?.steps).toHaveLength(2);

    const repeated = applyPlanSseEvent(created, { type: "plan_created", plan: initial });
    expect(repeated).toBe(created);
  });

  it("updates step progress and prevents terminal states from regressing on out-of-order events", () => {
    let state = applyPlanSseEvent(undefined, { type: "plan_created", plan: makePlan() });

    state = applyPlanSseEvent(state, {
      type: "plan_step_update",
      planId: "plan_1",
      step: { ...makePlan().steps[0]!, status: "running" },
    });
    expect(state?.steps[0]?.status).toBe("running");

    state = applyPlanSseEvent(state, {
      type: "plan_step_update",
      planId: "plan_1",
      step: {
        ...makePlan().steps[0]!,
        status: "completed",
        resultSummary: "Found 4 safe dishes.",
      },
    });
    expect(state?.steps[0]?.status).toBe("completed");
    expect(state?.steps[0]?.resultSummary).toBe("Found 4 safe dishes.");

    // Stale repeated "running" event must not regress "completed"
    state = applyPlanSseEvent(state, {
      type: "plan_step_update",
      planId: "plan_1",
      step: { ...makePlan().steps[0]!, status: "running" },
    });
    expect(state?.steps[0]?.status).toBe("completed");
  });

  it("ignores plan_step_update for a different planId and finalizes on plan_completed / done", () => {
    let state = applyPlanSseEvent(undefined, { type: "plan_created", plan: makePlan() });

    state = applyPlanSseEvent(state, {
      type: "plan_step_update",
      planId: "other_plan",
      step: { ...makePlan().steps[0]!, status: "failed" },
    });
    expect(state?.steps[0]?.status).toBe("ready");

    const finalPlan = makePlan({
      status: "halted_for_user",
      completedAt: "2026-12-24T12:00:02.000Z",
    });
    state = applyPlanSseEvent(state, { type: "plan_completed", plan: finalPlan });
    expect(state?.status).toBe("halted_for_user");

    state = applyPlanSseEvent(state, {
      type: "done",
      mode: "local_fallback",
      interrupted: false,
      fallbackUsed: false,
      content: "Done",
      toolTrace: [],
      cards: [],
      plan: finalPlan,
    });
    expect(state?.status).toBe("halted_for_user");
  });
});
