import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, readValidatedJson } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { cancelOrder } from "@/server/services/order-service";
import { cancelOrderSchema } from "@/server/validation/cart-orders";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id } = await context.params;
    const input = await readValidatedJson(request, cancelOrderSchema);
    const order = await cancelOrder(user.id, id, input, "web");
    return okResponse({ order }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
