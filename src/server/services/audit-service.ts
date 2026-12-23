import { prisma } from "@/server/db";
import { redactSensitiveString } from "@/server/errors";

export type AuditChannel = "web" | "concierge" | "mcp" | "eval";
export type AuditOutcome = "allow" | "deny" | "error";

export interface RecordAuditEventParams {
  userId?: string | null;
  channel?: AuditChannel;
  action: string;
  outcome: AuditOutcome;
  meta?: Record<string, string | number | boolean | null | undefined>;
}

/**
 * Shared audit logger. Always redacts sensitive token patterns before persistence.
 * Never throws so audit failures cannot mask primary security/business responses.
 */
export async function recordAuditEvent(
  params: RecordAuditEventParams,
): Promise<void> {
  try {
    let metaJson: string | null = null;
    if (params.meta) {
      metaJson = redactSensitiveString(JSON.stringify(params.meta));
    }

    await prisma.auditEvent.create({
      data: {
        userId: params.userId ?? null,
        channel: params.channel ?? "web",
        action: params.action,
        outcome: params.outcome,
        metaJson,
      },
    });
  } catch {
    // Audit logging failures should never mask the primary response.
  }
}
