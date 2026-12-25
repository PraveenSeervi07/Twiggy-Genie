import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, rateLimitedResponse } from "@/server/http/json";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { getGroupOrderForMember } from "@/server/services/group-order-service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const rl = checkRateLimit(`groups:get:${user.id}:${getClientIp(request)}`, 90, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const group = await getGroupOrderForMember(user.id, id);
    return okResponse({ group }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
