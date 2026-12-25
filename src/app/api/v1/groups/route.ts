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
  createGroupOrder,
  createGroupOrderSchema,
  listUserGroupOrders,
} from "@/server/services/group-order-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const rl = checkRateLimit(`groups:list:${user.id}:${getClientIp(request)}`, 60, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const groups = await listUserGroupOrders(user.id);
    return okResponse({ groups }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(`groups:create:${user.id}:${getClientIp(request)}`, 15, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const input = await readValidatedJson(request, createGroupOrderSchema);
    const result = await createGroupOrder(user.id, input);
    return okResponse(result, requestId, 201);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
