import { describe, expect, it } from "vitest";
import {
  MAX_PLAN_STEPS,
  parseMultiStepPlan,
  validatePlanDag,
  type PlannedStepInput,
} from "@/server/ai/plan-coordinator";

describe("agent-planner unit tests", () => {
  it("decomposes multi-part request into ordered DAG without auto-placing order", () => {
    const steps = parseMultiStepPlan(
      "Find vegetarian dinner under ₹500 in Bengaluru, compare options, and prepare the best one",
      {
        city: "bengaluru",
        dietaryType: "veg",
        excludeAllergens: ["peanuts"],
        maxPriceInr: 500,
      },
    );

    expect(steps).not.toBeNull();
    expect(steps!.map((s) => s.stepKey)).toEqual([
      "discover_dishes",
      "compare_options",
      "add_best_dish",
      "prepare_preview",
    ]);
    expect(steps!.some((s) => s.toolName === "place_order")).toBe(false);
    expect(() => validatePlanDag(steps!)).not.toThrow();
  });

  it("rejects cycles and forward dependencies in plan DAG", () => {
    const cyclic: PlannedStepInput[] = [
      { stepKey: "a", title: "Step A", toolName: "recommend_dishes", dependsOn: ["b"] },
      { stepKey: "b", title: "Step B", toolName: "view_cart", dependsOn: ["a"] },
    ];
    expect(() => validatePlanDag(cyclic)).toThrow(/Cycle or forward dependency/i);
  });

  it("rejects plans exceeding MAX_PLAN_STEPS", () => {
    const tooMany: PlannedStepInput[] = Array.from({ length: MAX_PLAN_STEPS + 1 }, (_, i) => ({
      stepKey: `s_${i}`,
      title: `Step ${i}`,
      toolName: "view_cart",
      dependsOn: i === 0 ? [] : [`s_${i - 1}`],
    }));
    expect(() => validatePlanDag(tooMany)).toThrow(/exceeds maximum/i);
  });

  it("rejects disallowed tools such as confirm_high_value", () => {
    const badTool: PlannedStepInput[] = [
      {
        stepKey: "bypass",
        title: "Bypass",
        toolName: "confirm_high_value" as never,
        dependsOn: [],
      },
    ];
    expect(() => validatePlanDag(badTool)).toThrow(/not permitted/i);
  });
});
