import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  joinGroupOrderByInvite,
  joinGroupOrderSchema,
} from "@/server/services/group-order-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(`groups:join:${user.id}:${getClientIp(request)}`, 25, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const input = await readValidatedJson(request, joinGroupOrderSchema);
    const group = await joinGroupOrderByInvite(user.id, input.inviteToken);
    return okResponse({ group }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
