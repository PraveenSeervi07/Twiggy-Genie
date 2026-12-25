import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, rateLimitedResponse } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { manageGroupInvite } from "@/server/services/group-order-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(`groups:invite:${user.id}:${getClientIp(request)}`, 20, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const res = await manageGroupInvite(user.id, id, "rotate");
    return okResponse(res, requestId, 200);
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
    const rl = checkRateLimit(`groups:invite:${user.id}:${getClientIp(request)}`, 20, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const res = await manageGroupInvite(user.id, id, "revoke");
    return okResponse(res, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
