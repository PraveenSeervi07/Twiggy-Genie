import type { Allergen, City, DietaryType } from "@/lib/domain/catalog";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { recordAuditEvent } from "@/server/services/audit-service";
import { redactForTrace, redactObjectForTrace } from "./prompt-safety";
import { isAllowedToolName, TOOL_METADATA, type AllowedToolName } from "./tool-contracts";

export const MAX_PLAN_STEPS = 6;
export const MAX_REPLANS = 1;

export type PlanStatus =
  | "planning"
  | "executing"
  | "completed"
  | "halted_for_user"
  | "partial"
  | "failed";

export type StepStatus =
  | "pending"
  | "ready"
  | "running"
  | "completed"
  | "blocked"
  | "failed"
  | "skipped";

export type PlanToolName = AllowedToolName | "synthesize_comparison" | null;

export interface PlannedStepInput {
  stepKey: string;
  title: string;
  toolName: PlanToolName;
  dependsOn: string[];
  args?: Record<string, unknown>;
}

export interface TaskStepDto {
  id: string;
  stepIndex: number;
  stepKey: string;
  title: string;
  toolName: string | null;
  dependsOn: string[];
  status: StepStatus;
  resultSummary: string | null;
  errorCode: string | null;
  replayed: boolean;
  startedAt: string | null;
  completedAt: string | null;
}

export interface TaskPlanDto {
  id: string;
  conversationId: string | null;
  goalSummary: string;
  mode: string;
  status: PlanStatus;
  currentStepIndex: number;
  replanCount: number;
  failureReason: string | null;
  steps: TaskStepDto[];
  createdAt: string;
  completedAt: string | null;
}

function safeParseDependsOn(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

export function validatePlanDag(steps: PlannedStepInput[]): void {
  if (steps.length === 0) {
    throw new AppError("INVALID_PLAN", 400, "Plan must contain at least one step.");
  }
  if (steps.length > MAX_PLAN_STEPS) {
    throw new AppError(
      "INVALID_PLAN",
      400,
      `Plan exceeds maximum of ${MAX_PLAN_STEPS} steps.`,
    );
  }

  const indexByKey = new Map<string, number>();
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (!step.stepKey || indexByKey.has(step.stepKey)) {
      throw new AppError(
        "INVALID_PLAN",
        400,
        `Duplicate or empty stepKey '${step.stepKey}'.`,
      );
    }
    if (
      step.toolName !== null &&
      step.toolName !== "synthesize_comparison" &&
      !isAllowedToolName(step.toolName)
    ) {
      throw new AppError(
        "TOOL_NOT_ALLOWED",
        403,
        `Tool '${step.toolName}' is not permitted in agent plans.`,
      );
    }
    indexByKey.set(step.stepKey, i);
  }

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    for (const dep of step.dependsOn) {
      const depIndex = indexByKey.get(dep);
      if (depIndex === undefined) {
        throw new AppError(
          "INVALID_PLAN",
          400,
          `Step '${step.stepKey}' depends on unknown step '${dep}'.`,
        );
      }
      if (depIndex >= i) {
        throw new AppError(
          "INVALID_PLAN",
          400,
          `Cycle or forward dependency detected: '${step.stepKey}' cannot depend on '${dep}'.`,
        );
      }
    }
  }
}

export function parseMultiStepPlan(
  message: string,
  hints: {
    city?: City;
    dietaryType?: DietaryType;
    excludeAllergens: Allergen[];
    maxPriceInr?: number;
    query?: string;
  },
): PlannedStepInput[] | null {
  const lower = message.toLowerCase();
  const wantsCompare = /\b(compare|comparison|best|top|versus|vs)\b/i.test(lower);
  const wantsPrepare =
    /\b(prepare|add\s+.*cart|put\s+.*cart|ready\s+to\s+order|preview)\b/i.test(lower);
  const isMultiClause =
    (wantsCompare && wantsPrepare) ||
    (/\b(find|search|recommend|show)\b/i.test(lower) && (wantsCompare || wantsPrepare));

  if (!isMultiClause) {
    return null;
  }

  const steps: PlannedStepInput[] = [
    {
      stepKey: "discover_dishes",
      title: "Discover safe matching dishes",
      toolName: "recommend_dishes",
      dependsOn: [],
      args: {
        ...(hints.city ? { city: hints.city } : {}),
        ...(hints.query ? { query: hints.query } : {}),
        ...(hints.dietaryType ? { dietaryType: hints.dietaryType } : {}),
        ...(hints.excludeAllergens.length > 0
          ? { excludeAllergens: hints.excludeAllergens }
          : {}),
        ...(hints.maxPriceInr ? { maxPriceInr: hints.maxPriceInr } : {}),
        openOnly: true,
        limit: 5,
      },
    },
  ];

  let prevKey = "discover_dishes";

  if (wantsCompare) {
    steps.push({
      stepKey: "compare_options",
      title: "Compare top safe options",
      toolName: "synthesize_comparison",
      dependsOn: [prevKey],
    });
    prevKey = "compare_options";
  }

  if (wantsPrepare) {
    steps.push({
      stepKey: "add_best_dish",
      title: "Add best safe dish to cart",
      toolName: "add_to_cart",
      dependsOn: [prevKey],
    });
    steps.push({
      stepKey: "prepare_preview",
      title: "Generate order preview for confirmation",
      toolName: "preview_order",
      dependsOn: ["add_best_dish"],
    });
  }

  return steps;
}

function toDto(row: {
  id: string;
  conversationId: string | null;
  goalSummary: string;
  mode: string;
  status: string;
  currentStepIndex: number;
  replanCount: number;
  failureReason: string | null;
  createdAt: Date;
  completedAt: Date | null;
  steps: Array<{
    id: string;
    stepIndex: number;
    stepKey: string;
    title: string;
    toolName: string | null;
    dependsOnJson: string;
    status: string;
    resultSummary: string | null;
    errorCode: string | null;
    replayed: boolean;
    startedAt: Date | null;
    completedAt: Date | null;
  }>;
}): TaskPlanDto {
  return {
    id: row.id,
    conversationId: row.conversationId,
    goalSummary: row.goalSummary,
    mode: row.mode,
    status: row.status as PlanStatus,
    currentStepIndex: row.currentStepIndex,
    replanCount: row.replanCount,
    failureReason: row.failureReason,
    steps: row.steps
      .slice()
      .sort((a, b) => a.stepIndex - b.stepIndex)
      .map((s) => ({
        id: s.id,
        stepIndex: s.stepIndex,
        stepKey: s.stepKey,
        title: s.title,
        toolName: s.toolName,
        dependsOn: safeParseDependsOn(s.dependsOnJson),
        status: s.status as StepStatus,
        resultSummary: s.resultSummary,
        errorCode: s.errorCode,
        replayed: s.replayed,
        startedAt: s.startedAt ? s.startedAt.toISOString() : null,
        completedAt: s.completedAt ? s.completedAt.toISOString() : null,
      })),
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

export async function getTaskPlanForUser(
  userId: string,
  planId: string,
): Promise<TaskPlanDto> {
  const row = await prisma.agentTaskPlan.findFirst({
    where: { id: planId, userId },
    include: { steps: { orderBy: { stepIndex: "asc" } } },
  });
  if (!row) {
    throw new AppError("NOT_FOUND", 404, "Task plan not found.");
  }
  return toDto(row);
}

export class PlanCoordinator {
  private plan!: TaskPlanDto;
  private readonly userId: string;

  private constructor(userId: string, plan: TaskPlanDto) {
    this.userId = userId;
    this.plan = plan;
  }

  static async createOrResume(params: {
    userId: string;
    conversationId?: string;
    turnIdempotencyKey: string;
    goalSummary: string;
    mode: string;
    steps: PlannedStepInput[];
  }): Promise<PlanCoordinator> {
    const existing = await prisma.agentTaskPlan.findUnique({
      where: {
        userId_turnIdempotencyKey: {
          userId: params.userId,
          turnIdempotencyKey: params.turnIdempotencyKey,
        },
      },
      include: { steps: { orderBy: { stepIndex: "asc" } } },
    });

    if (existing) {
      return new PlanCoordinator(params.userId, toDto(existing));
    }

    validatePlanDag(params.steps);

    const created = await prisma.agentTaskPlan.create({
      data: {
        userId: params.userId,
        conversationId: params.conversationId ?? null,
        turnIdempotencyKey: params.turnIdempotencyKey,
        goalSummary: redactForTrace(params.goalSummary.slice(0, 160)),
        mode: params.mode,
        status: "executing",
        maxSteps: MAX_PLAN_STEPS,
        currentStepIndex: 0,
        steps: {
          create: params.steps.map((s, idx) => ({
            stepIndex: idx,
            stepKey: s.stepKey,
            title: redactForTrace(s.title.slice(0, 120)),
            toolName: s.toolName,
            dependsOnJson: JSON.stringify(s.dependsOn),
            status: s.dependsOn.length === 0 ? "ready" : "pending",
            inputSummaryJson: s.args
              ? JSON.stringify(redactObjectForTrace(s.args))
              : null,
          })),
        },
      },
      include: { steps: { orderBy: { stepIndex: "asc" } } },
    });

    await recordAuditEvent({
      userId: params.userId,
      channel: "concierge",
      action: "ai.plan.created",
      outcome: "allow",
      meta: { planId: created.id, stepCount: params.steps.length, mode: params.mode },
    });

    return new PlanCoordinator(params.userId, toDto(created));
  }

  getSnapshot(): TaskPlanDto {
    return this.plan;
  }

  getStep(stepKey: string): TaskStepDto | undefined {
    return this.plan.steps.find((s) => s.stepKey === stepKey);
  }

  async updateStep(
    stepKey: string,
    status: StepStatus,
    details?: {
      resultSummary?: string;
      errorCode?: string;
      replayed?: boolean;
      idempotencyKey?: string;
    },
  ): Promise<TaskStepDto> {
    const step = this.getStep(stepKey);
    if (!step) {
      throw new AppError("NOT_FOUND", 404, `Step '${stepKey}' not found.`);
    }

    const now = new Date();
    const updated = await prisma.agentTaskStep.update({
      where: { id: step.id },
      data: {
        status,
        ...(details?.resultSummary !== undefined
          ? { resultSummary: redactForTrace(details.resultSummary.slice(0, 240)) }
          : {}),
        ...(details?.errorCode !== undefined ? { errorCode: details.errorCode } : {}),
        ...(details?.replayed !== undefined ? { replayed: details.replayed } : {}),
        ...(details?.idempotencyKey !== undefined
          ? { idempotencyKey: details.idempotencyKey }
          : {}),
        ...(status === "running" && !step.startedAt ? { startedAt: now } : {}),
        ...(status === "completed" ||
        status === "failed" ||
        status === "blocked" ||
        status === "skipped"
          ? { completedAt: now }
          : {}),
      },
    });

    if (status === "running") {
      await prisma.agentTaskPlan.update({
        where: { id: this.plan.id },
        data: { currentStepIndex: step.stepIndex },
      });
      this.plan.currentStepIndex = step.stepIndex;
    }

    const dto: TaskStepDto = {
      id: updated.id,
      stepIndex: updated.stepIndex,
      stepKey: updated.stepKey,
      title: updated.title,
      toolName: updated.toolName,
      dependsOn: safeParseDependsOn(updated.dependsOnJson),
      status: updated.status as StepStatus,
      resultSummary: updated.resultSummary,
      errorCode: updated.errorCode,
      replayed: updated.replayed,
      startedAt: updated.startedAt ? updated.startedAt.toISOString() : null,
      completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
    };

    const idx = this.plan.steps.findIndex((s) => s.stepKey === stepKey);
    if (idx !== -1) this.plan.steps[idx] = dto;

    if (status === "blocked") {
      await recordAuditEvent({
        userId: this.userId,
        channel: "concierge",
        action: "ai.plan.step_blocked",
        outcome: "deny",
        meta: { planId: this.plan.id, stepKey, errorCode: details?.errorCode },
      });
    }

    return dto;
  }

  async skipDependents(failedStepKey: string): Promise<TaskStepDto[]> {
    const blockedKeys = new Set<string>([failedStepKey]);
    const skipped: TaskStepDto[] = [];

    for (const step of this.plan.steps) {
      if (
        step.status === "pending" ||
        step.status === "ready"
      ) {
        if (step.dependsOn.some((dep) => blockedKeys.has(dep))) {
          blockedKeys.add(step.stepKey);
          const updated = await this.updateStep(step.stepKey, "skipped", {
            resultSummary: `Skipped because '${failedStepKey}' did not complete.`,
          });
          skipped.push(updated);
        }
      }
    }
    return skipped;
  }

  canReplan(toolName: PlanToolName): boolean {
    if (this.plan.replanCount >= MAX_REPLANS) return false;
    if (!toolName || toolName === "synthesize_comparison") return false;
    return TOOL_METADATA[toolName].readOnlyHint;
  }

  async recordReplan(stepKey: string): Promise<void> {
    const updated = await prisma.agentTaskPlan.update({
      where: { id: this.plan.id },
      data: { replanCount: { increment: 1 } },
    });
    this.plan.replanCount = updated.replanCount;
    await recordAuditEvent({
      userId: this.userId,
      channel: "concierge",
      action: "ai.plan.replanned",
      outcome: "allow",
      meta: { planId: this.plan.id, stepKey, replanCount: updated.replanCount },
    });
  }

  async completePlan(
    status: Extract<PlanStatus, "completed" | "halted_for_user" | "partial" | "failed">,
    failureReason?: string,
  ): Promise<TaskPlanDto> {
    const now = new Date();
    await prisma.agentTaskPlan.update({
      where: { id: this.plan.id },
      data: {
        status,
        ...(failureReason ? { failureReason: redactForTrace(failureReason) } : {}),
        completedAt: now,
      },
    });
    this.plan.status = status;
    this.plan.failureReason = failureReason ?? null;
    this.plan.completedAt = now.toISOString();

    await recordAuditEvent({
      userId: this.userId,
      channel: "concierge",
      action: status === "failed" ? "ai.plan.failed" : "ai.plan.completed",
      outcome: status === "failed" ? "error" : "allow",
      meta: { planId: this.plan.id, status },
    });

    return this.plan;
  }
}
