import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import {
  computeReliabilityTrend,
  DETERMINISTIC_EVAL_CASES,
  runDeterministicEvalSuite,
} from "@/server/services/eval-service";

let userId = "";

beforeAll(async () => {
  const passwordHash = await hashPassword("EvalTestPass#2026");
  const user = await prisma.user.upsert({
    where: { email: "eval-runner@twiggy.test" },
    update: {},
    create: {
      email: "eval-runner@twiggy.test",
      name: "Eval Runner",
      passwordHash,
    },
  });
  userId = user.id;
});

describe("deterministic evaluation suite integration", () => {
  it("executes all 30 deterministic eval cases (EVAL-01..EVAL-30), persists results, and computes trend only with >= 2 runs", async () => {
    expect(DETERMINISTIC_EVAL_CASES).toHaveLength(30);
    const run1 = await runDeterministicEvalSuite(userId);
    expect(run1.totalCases).toBe(30);
    expect(run1.passedCases).toBe(30);
    expect(run1.passRate).toBe(100);

    const singleTrend = computeReliabilityTrend([run1]);
    expect(singleTrend.trendAvailable).toBe(false);

    const run2 = await runDeterministicEvalSuite(userId);
    const twoTrend = computeReliabilityTrend([run2, run1]);
    expect(twoTrend.trendAvailable).toBe(true);
    expect(twoTrend.deltaPercent).toBe(0);
  });
});
