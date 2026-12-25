import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { AppError, createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { createMcpApiToken } from "@/server/mcp/mcp-auth";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { recordAuditEvent } from "@/server/services/audit-service";

export const dynamic = "force-dynamic";

const createTokenSchema = z
  .object({
    label: z.string().trim().min(2).max(64),
    ttlDays: z.number().int().min(1).max(90).default(30),
  })
  .strict();

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const rl = checkRateLimit(
      `mcp-tokens:get:${user.id}:${getClientIp(request)}`,
      60,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const tokens = await prisma.mcpApiToken.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        label: true,
        tokenPrefix: true,
        scopes: true,
        lastUsedAt: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });

    return okResponse({ tokens }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(
      `mcp-tokens:post:${user.id}:${getClientIp(request)}`,
      15,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const input = await readValidatedJson(request, createTokenSchema);
    const created = await createMcpApiToken(user.id, input.label, input.ttlDays);

    return okResponse({ token: created }, requestId, 201);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(
      `mcp-tokens:delete:${user.id}:${getClientIp(request)}`,
      30,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim();
    if (!id) {
      throw new AppError("VALIDATION_ERROR", 400, "Token id is required.");
    }

    const result = await prisma.mcpApiToken.updateMany({
      where: {
        id,
        userId: user.id,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    if (result.count === 0) {
      throw new AppError("NOT_FOUND", 404, "Active MCP token not found.");
    }

    await recordAuditEvent({
      userId: user.id,
      channel: "mcp",
      action: "mcp.token_revoked",
      outcome: "allow",
      meta: { tokenId: id },
    });

    return NextResponse.json(
      { data: { revokedId: id }, meta: { requestId } },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
