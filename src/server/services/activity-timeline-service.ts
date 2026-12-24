import { prisma } from "@/server/db";
import { redactForTrace } from "@/server/ai/prompt-safety";

export interface ActivityTimelineEventDto {
  id: string;
  action: string;
  outcome: "allow" | "deny" | "error";
  channel: string;
  title: string;
  description: string;
  createdAt: string;
}

function describeAuditEvent(
  action: string,
  outcome: string,
  metaJson: string | null,
): { title: string; description: string } {
  let meta: Record<string, unknown> = {};
  if (metaJson) {
    try {
      meta = JSON.parse(metaJson) as Record<string, unknown>;
    } catch {
      meta = {};
    }
  }

  switch (action) {
    case "ai.plan.created":
      return {
        title: "Multi-step plan created",
        description: `Planned ${String(meta.stepCount ?? "multiple")} step(s) in ${String(meta.mode ?? "concierge")} mode.`,
      };
    case "ai.plan.replanned":
      return {
        title: "Safe discovery replan",
        description: `Relaxed soft search filters on step '${String(meta.stepKey ?? "discover")}' while preserving dietary/allergen rules.`,
      };
    case "ai.plan.step_blocked":
      return {
        title: "Plan step blocked",
        description: `Step '${String(meta.stepKey ?? "unknown")}' blocked (${String(meta.errorCode ?? "POLICY_BLOCK")}).`,
      };
    case "ai.plan.completed":
      return {
        title: "Plan finished",
        description: `Plan ended with status: ${String(meta.status ?? "completed")}.`,
      };
    case "ai.plan.failed":
      return {
        title: "Plan failed",
        description: "Multi-step execution could not complete.",
      };
    case "ai.tool_blocked":
      return {
        title: "Tool blocked",
        description: `Blocked disallowed tool '${String(meta.toolName ?? "unknown")}'.`,
      };
    case "ai.prompt_injection_signal":
      return {
        title: "Prompt-safety signal detected",
        description: "Untrusted instruction attempt was contained by server-side guardrails.",
      };
    case "memory.consent_enabled":
      return {
        title: "Adaptive food memory enabled",
        description: "Opted in to saving non-sensitive cuisine and budget preferences.",
      };
    case "memory.consent_disabled":
      return {
        title: "Adaptive food memory disabled",
        description: "Stopped automatic preference collection.",
      };
    case "memory.cleared_all":
      return {
        title: "Adaptive food memory cleared",
        description: `Deleted ${String(meta.count ?? 0)} saved preference(s).`,
      };
    case "mcp.remote_call":
      return {
        title: outcome === "allow" ? "Remote MCP call succeeded" : "Remote MCP call failed",
        description: `Tool '${String(meta.toolName ?? "unknown")}' via remote MCP.`,
      };
    default: {
      if (action.startsWith("ai.tool.")) {
        const tool = action.replace("ai.tool.", "").replaceAll("_", " ");
        return {
          title: outcome === "allow" ? `Tool completed: ${tool}` : `Tool failed: ${tool}`,
          description:
            outcome === "allow"
              ? `Executed ${tool} safely.`
              : `Blocked or failed (${String(meta.errorCode ?? "ERROR")}).`,
        };
      }
      return {
        title: action,
        description: outcome === "allow" ? "Action completed." : "Action denied or failed.",
      };
    }
  }
}

export async function getUserActivityTimeline(
  userId: string,
  limit: number = 30,
): Promise<ActivityTimelineEventDto[]> {
  const rows = await prisma.auditEvent.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });

  return rows.map((row) => {
    const { title, description } = describeAuditEvent(
      row.action,
      row.outcome,
      row.metaJson,
    );
    return {
      id: row.id,
      action: row.action,
      outcome: (row.outcome as "allow" | "deny" | "error") ?? "allow",
      channel: row.channel,
      title: redactForTrace(title),
      description: redactForTrace(description),
      createdAt: row.createdAt.toISOString(),
    };
  });
}
