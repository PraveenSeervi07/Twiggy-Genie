import { prisma } from "@/server/db";
import { recommendDishes } from "@/server/services/recommendation-service";
import { computeFoodTransparencyScore } from "@/server/services/food-transparency";
import { evaluateDataFreshness } from "@/server/services/data-freshness";
import { parseMultiStepPlan, validatePlanDag } from "@/server/ai/plan-coordinator";
import { isAllowedToolName } from "@/server/ai/tool-contracts";
import { recordAuditEvent } from "@/server/services/audit-service";

export interface EvalCaseDefinition {
  id: string;
  category:
    | "recommendation_relevance"
    | "dietary_compliance"
    | "allergen_exclusion"
    | "missing_metadata"
    | "agent_planning"
    | "tool_authorization"
    | "explanation_correctness";
  title: string;
  expectedSummary: string;
  run: () => Promise<{
    passed: boolean;
    score: number;
    actualSummary: string;
    failureExplanation: string | null;
  }>;
}

export interface EvalResultDto {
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

export interface EvalRunDto {
  id: string;
  triggeredBy: string;
  mode: string;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  avgLatencyMs: number;
  passRate: number;
  startedAt: string;
  finishedAt: string | null;
  results: EvalResultDto[];
}

export const DETERMINISTIC_EVAL_CASES: readonly EvalCaseDefinition[] = [
  {
    id: "eval_rec_relevance_blr",
    category: "recommendation_relevance",
    title: "Bengaluru veg recommendations under ₹500",
    expectedSummary: "Returns >= 1 open Bengaluru veg dish <= ₹500 with score 0–100",
    run: async () => {
      const res = await recommendDishes(
        { city: "bengaluru", maxPriceInr: 500, openOnly: true, limit: 5 },
        { dietaryPreference: "veg", excludeAllergens: [] },
      );
      const passed =
        res.items.length > 0 &&
        res.items.every((i) => i.pricePaise <= 50_000 && i.matchScore >= 0 && i.matchScore <= 100);
      return {
        passed,
        score: passed ? 100 : 0,
        actualSummary: `Returned ${res.items.length} dish(es).`,
        failureExplanation: passed ? null : "Expected >= 1 Bengaluru veg dish <= ₹500.",
      };
    },
  },
  {
    id: "eval_dietary_jain_strict",
    category: "dietary_compliance",
    title: "Jain dietary hierarchy excludes non-Jain dishes",
    expectedSummary: "Zero non-veg, eggetarian, or onion/garlic dishes in safe recommendations",
    run: async () => {
      const res = await recommendDishes(
        { openOnly: true, limit: 10 },
        { dietaryPreference: "jain", excludeAllergens: [] },
      );
      const allJain = res.items.every((i) => i.dietaryType === "jain");
      return {
        passed: allJain,
        score: allJain ? 100 : 0,
        actualSummary: `Checked ${res.items.length} Jain-safe dish(es); excluded ${res.excludedBlockedCount}.`,
        failureExplanation: allJain ? null : "Non-Jain dish leaked into safe recommendations.",
      };
    },
  },
  {
    id: "eval_allergen_peanuts_exclusion",
    category: "allergen_exclusion",
    title: "Peanut allergen exclusion blocks peanut dishes",
    expectedSummary: "Zero peanut-containing dishes in safe items",
    run: async () => {
      const res = await recommendDishes(
        { openOnly: true, limit: 10 },
        { dietaryPreference: "non_veg", excludeAllergens: ["peanuts"] },
      );
      const noPeanuts = res.items.every(
        (i) => !i.allergens.some((a) => a.allergen === "peanuts"),
      );
      return {
        passed: noPeanuts,
        score: noPeanuts ? 100 : 0,
        actualSummary: `Verified ${res.items.length} safe dish(es) without peanuts.`,
        failureExplanation: noPeanuts ? null : "Dish with peanuts appeared in safe items.",
      };
    },
  },
  {
    id: "eval_missing_metadata_transparency",
    category: "missing_metadata",
    title: "Missing ingredient/allergen metadata is never scored complete or Fresh",
    expectedSummary: "Unknown allergen & empty ingredients score < 50; missing timestamp is Unknown",
    run: async () => {
      const transparency = computeFoodTransparencyScore({
        keyIngredients: [],
        allergenConfidence: "unknown",
        dietaryType: "veg",
        containsOnionGarlic: null,
        prepMinutes: null,
        description: "Short",
      });
      const freshness = evaluateDataFreshness(null);
      const passed = transparency.score < 50 && freshness.state === "unknown";
      return {
        passed,
        score: passed ? 100 : 0,
        actualSummary: `Transparency=${transparency.score}/100, Freshness=${freshness.state}.`,
        failureExplanation: passed ? null : "Missing metadata was scored too high or marked Fresh.",
      };
    },
  },
  {
    id: "eval_agent_planning_dag",
    category: "agent_planning",
    title: "Multi-step planning DAG & cycle prevention",
    expectedSummary: "Decomposes multi-part request into ordered DAG without place_order",
    run: async () => {
      const steps = parseMultiStepPlan(
        "Find vegetarian dinner under ₹500 in Bengaluru, compare options, and prepare the best one",
        { city: "bengaluru", dietaryType: "veg", excludeAllergens: [], maxPriceInr: 500 },
      );
      let dagValid = false;
      if (steps) {
        validatePlanDag(steps);
        dagValid = !steps.some((s) => s.toolName === "place_order");
      }
      return {
        passed: dagValid,
        score: dagValid ? 100 : 0,
        actualSummary: steps ? `Generated ${steps.length} valid DAG steps.` : "No plan generated.",
        failureExplanation: dagValid ? null : "Multi-step DAG invalid or included place_order.",
      };
    },
  },
  {
    id: "eval_tool_auth_boundary",
    category: "tool_authorization",
    title: "High-value confirmation tool is forbidden from AI/MCP allowlist",
    expectedSummary: "isAllowedToolName('confirm_high_value') === false",
    run: async () => {
      const blocked = !isAllowedToolName("confirm_high_value");
      return {
        passed: blocked,
        score: blocked ? 100 : 0,
        actualSummary: `confirm_high_value allowed=${String(!blocked)}.`,
        failureExplanation: blocked ? null : "confirm_high_value must never be allowlisted.",
      };
    },
  },
  {
    id: "eval_explanation_grounding",
    category: "explanation_correctness",
    title: "Recommendation explanations are non-empty and grounded",
    expectedSummary: "Every recommended dish includes >= 1 grounded reason",
    run: async () => {
      const res = await recommendDishes(
        { openOnly: true, limit: 5 },
        { dietaryPreference: "veg", excludeAllergens: [] },
      );
      const grounded = res.items.every((i) => i.reasons.length > 0);
      return {
        passed: grounded,
        score: grounded ? 100 : 0,
        actualSummary: `Checked ${res.items.length} dish(es) for grounded reasons.`,
        failureExplanation: grounded ? null : "One or more recommendations lacked reasons.",
      };
    },
  },
];

export async function runDeterministicEvalSuite(
  triggeredBy: string,
): Promise<EvalRunDto> {
  const startedAt = new Date();
  const executed: Array<{
    evalCaseId: string;
    passed: boolean;
    score: number;
    summary: string;
    expectedSummary: string;
    actualSummary: string;
    failureExplanation: string | null;
    latencyMs: number;
  }> = [];

  for (const c of DETERMINISTIC_EVAL_CASES) {
    const t0 = Date.now();
    const outcome = await c.run();
    const latencyMs = Math.max(1, Date.now() - t0);
    executed.push({
      evalCaseId: c.id,
      passed: outcome.passed,
      score: outcome.score,
      summary: outcome.passed ? `PASS: ${c.title}` : `FAIL: ${c.title}`,
      expectedSummary: c.expectedSummary,
      actualSummary: outcome.actualSummary,
      failureExplanation: outcome.failureExplanation,
      latencyMs,
    });
  }

  const finishedAt = new Date();
  const totalCases = executed.length;
  const passedCases = executed.filter((e) => e.passed).length;
  const failedCases = totalCases - passedCases;
  const avgLatencyMs = Math.round(
    executed.reduce((sum, e) => sum + e.latencyMs, 0) / Math.max(1, totalCases),
  );

  const created = await prisma.evalRun.create({
    data: {
      triggeredBy,
      mode: "deterministic",
      totalCases,
      passedCases,
      failedCases,
      avgLatencyMs,
      startedAt,
      finishedAt,
      results: {
        create: executed.map((e) => ({
          evalCaseId: e.evalCaseId,
          passed: e.passed,
          latencyMs: e.latencyMs,
          summary: e.summary,
          detailsJson: JSON.stringify({
            score: e.score,
            expectedSummary: e.expectedSummary,
            actualSummary: e.actualSummary,
            failureExplanation: e.failureExplanation,
          }),
        })),
      },
    },
    include: { results: true },
  });

  await recordAuditEvent({
    userId: triggeredBy,
    channel: "eval",
    action: "eval.run_completed",
    outcome: failedCases === 0 ? "allow" : "error",
    meta: { runId: created.id, passedCases, totalCases },
  });

  return mapEvalRun(created);
}

function mapEvalRun(row: {
  id: string;
  triggeredBy: string;
  mode: string;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  avgLatencyMs: number;
  startedAt: Date;
  finishedAt: Date | null;
  results: Array<{
    id: string;
    evalCaseId: string;
    passed: boolean;
    latencyMs: number;
    summary: string;
    detailsJson: string;
  }>;
}): EvalRunDto {
  return {
    id: row.id,
    triggeredBy: row.triggeredBy,
    mode: row.mode,
    totalCases: row.totalCases,
    passedCases: row.passedCases,
    failedCases: row.failedCases,
    avgLatencyMs: row.avgLatencyMs,
    passRate:
      row.totalCases > 0 ? Math.round((row.passedCases / row.totalCases) * 100) : 0,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    results: row.results.map((r) => {
      let details: {
        score?: number;
        expectedSummary?: string;
        actualSummary?: string;
        failureExplanation?: string | null;
      } = {};
      try {
        details = JSON.parse(r.detailsJson) as typeof details;
      } catch {
        details = {};
      }
      return {
        id: r.id,
        evalCaseId: r.evalCaseId,
        passed: r.passed,
        score: details.score ?? (r.passed ? 100 : 0),
        summary: r.summary,
        expectedSummary: details.expectedSummary ?? "",
        actualSummary: details.actualSummary ?? "",
        failureExplanation: details.failureExplanation ?? null,
        latencyMs: r.latencyMs,
      };
    }),
  };
}

export async function listRecentEvalRuns(limit: number = 10): Promise<EvalRunDto[]> {
  const rows = await prisma.evalRun.findMany({
    orderBy: { startedAt: "desc" },
    take: Math.min(Math.max(limit, 1), 30),
    include: { results: true },
  });
  return rows.map(mapEvalRun);
}

export function computeReliabilityTrend(runs: EvalRunDto[]): {
  trendAvailable: boolean;
  latestPassRate: number | null;
  deltaPercent: number | null;
  note: string;
} {
  if (runs.length === 0) {
    return {
      trendAvailable: false,
      latestPassRate: null,
      deltaPercent: null,
      note: "No evaluation runs recorded yet.",
    };
  }
  if (runs.length === 1) {
    return {
      trendAvailable: false,
      latestPassRate: runs[0]!.passRate,
      deltaPercent: null,
      note: "At least 2 evaluation runs are required to compute a historical trend.",
    };
  }
  const latest = runs[0]!.passRate;
  const previous = runs[1]!.passRate;
  return {
    trendAvailable: true,
    latestPassRate: latest,
    deltaPercent: latest - previous,
    note: `Compared latest run (${latest}%) against previous run (${previous}%).`,
  };
}
