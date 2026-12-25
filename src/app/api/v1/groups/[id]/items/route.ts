import { requireUser } from "@/server/auth/session";
import { AppError, createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  removeGroupOrderItem,
  upsertGroupItemSchema,
  upsertGroupOrderItem,
} from "@/server/services/group-order-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(`groups:items:${user.id}:${getClientIp(request)}`, 40, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const input = await readValidatedJson(request, upsertGroupItemSchema);
    const group = await upsertGroupOrderItem(user.id, id, input);
    return okResponse({ group }, requestId, 200);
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
    const rl = checkRateLimit(`groups:items:${user.id}:${getClientIp(request)}`, 40, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const url = new URL(request.url);
    const itemId = url.searchParams.get("itemId")?.trim();
    if (!itemId) {
      throw new AppError("VALIDATION_ERROR", 400, "Query parameter itemId is required.");
    }

    const { id } = await context.params;
    const group = await removeGroupOrderItem(user.id, id, itemId);
    return okResponse({ group }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
