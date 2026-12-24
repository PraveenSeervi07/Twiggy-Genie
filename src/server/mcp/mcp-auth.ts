import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { recordAuditEvent } from "@/server/services/audit-service";
import type { ToolPrincipal } from "@/server/ai/tool-executor";

export function hashMcpToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function createMcpApiToken(
  userId: string,
  label: string,
  ttlDays: number = 30,
): Promise<{
  id: string;
  label: string;
  tokenPrefix: string;
  rawToken: string;
  expiresAt: string;
}> {
  const cleanLabel = label.trim().slice(0, 64) || "MCP Client Token";
  const secret = randomBytes(24).toString("base64url");
  const rawToken = `tg_mcp_${secret}`;
  const tokenPrefix = rawToken.slice(0, 14);
  const tokenHash = hashMcpToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

  const created = await prisma.mcpApiToken.create({
    data: {
      userId,
      label: cleanLabel,
      tokenPrefix,
      tokenHash,
      scopes: "mcp:all",
      expiresAt,
    },
  });

  await recordAuditEvent({
    userId,
    channel: "mcp",
    action: "mcp.token_created",
    outcome: "allow",
    meta: { tokenId: created.id, tokenPrefix },
  });

  return {
    id: created.id,
    label: created.label,
    tokenPrefix: created.tokenPrefix,
    rawToken,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function authenticateMcpBearerToken(
  authorizationHeader: string | null,
): Promise<ToolPrincipal> {
  if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
    throw new AppError("UNAUTHORIZED", 401, "Missing Bearer token.");
  }
  const rawToken = authorizationHeader.slice("Bearer ".length).trim();
  if (!rawToken || rawToken.length < 16) {
    throw new AppError("UNAUTHORIZED", 401, "Invalid Bearer token.");
  }

  const tokenHash = hashMcpToken(rawToken);
  const record = await prisma.mcpApiToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      revokedAt: true,
      expiresAt: true,
    },
  });

  if (!record || record.revokedAt) {
    throw new AppError("UNAUTHORIZED", 401, "MCP token is invalid or revoked.");
  }
  if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) {
    throw new AppError("UNAUTHORIZED", 401, "MCP token has expired.");
  }

  await prisma.mcpApiToken
    .update({
      where: { id: record.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  return {
    userId: record.userId,
    channel: "mcp",
  };
}
