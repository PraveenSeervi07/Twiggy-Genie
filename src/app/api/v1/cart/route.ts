import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { clearCart, getCart } from "@/server/services/cart-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();

  try {
    const user = await requireUser();
    const cart = await getCart(user.id);
    return okResponse({ cart }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const cart = await clearCart(user.id, "web");
    return okResponse({ cart }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
