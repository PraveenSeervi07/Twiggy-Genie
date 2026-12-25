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
  placeGroupOrder,
  placeGroupOrderSchema,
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
    const rl = checkRateLimit(`groups:place:${user.id}:${getClientIp(request)}`, 15, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const input = await readValidatedJson(request, placeGroupOrderSchema);
    const order = await placeGroupOrder(user.id, id, input);
    return okResponse({ order }, requestId, 201);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
