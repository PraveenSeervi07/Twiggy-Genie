import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  deleteFoodMemoryItem,
  updateFoodMemoryItem,
  updateMemoryItemSchema,
} from "@/server/services/food-memory-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(
      `memory:patch:${user.id}:${getClientIp(request)}`,
      30,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const input = await readValidatedJson(request, updateMemoryItemSchema);
    const item = await updateFoodMemoryItem(user.id, id, input.value);
    return NextResponse.json(
      { item },
      { headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(
      `memory:del:${user.id}:${getClientIp(request)}`,
      30,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    await deleteFoodMemoryItem(user.id, id);
    return NextResponse.json(
      { deleted: true },
      { headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
