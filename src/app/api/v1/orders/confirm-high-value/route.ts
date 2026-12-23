import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { confirmHighValueOrder } from "@/server/services/order-service";
import { confirmHighValueSchema } from "@/server/validation/cart-orders";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();

    const rl = checkRateLimit(
      `orders:high-value:${user.id}:${getClientIp(request)}`,
      15,
      5 * 60 * 1000,
    );
    if (!rl.allowed) {
      return rateLimitedResponse(requestId, rl.retryAfterSeconds);
    }

    const input = await readValidatedJson(request, confirmHighValueSchema);
    const confirmation = await confirmHighValueOrder(user.id, input, "web");
    return okResponse({ confirmation }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
