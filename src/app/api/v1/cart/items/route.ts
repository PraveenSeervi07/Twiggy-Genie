import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, readValidatedJson } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { addToCart } from "@/server/services/cart-service";
import { addToCartSchema } from "@/server/validation/cart-orders";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const input = await readValidatedJson(request, addToCartSchema);
    const cart = await addToCart(user.id, input, "web");
    return okResponse({ cart }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
