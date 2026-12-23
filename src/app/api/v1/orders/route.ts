import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { listOrders, placeOrder } from "@/server/services/order-service";
import { placeOrderSchema } from "@/server/validation/cart-orders";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();

  try {
    const user = await requireUser();
    const orders = await listOrders(user.id);
    return okResponse({ orders }, requestId, 200);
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
      `orders:place:${user.id}:${getClientIp(request)}`,
      20,
      5 * 60 * 1000,
    );
    if (!rl.allowed) {
      return rateLimitedResponse(requestId, rl.retryAfterSeconds);
    }

    const input = await readValidatedJson(request, placeOrderSchema);
    const order = await placeOrder(user.id, input, "web");
    return okResponse({ order }, requestId, 201);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
