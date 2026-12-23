import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, readValidatedJson } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { removeCartItem, updateCartItem } from "@/server/services/cart-service";
import { updateCartItemSchema } from "@/server/validation/cart-orders";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id } = await context.params;
    const input = await readValidatedJson(request, updateCartItemSchema);
    const cart = await updateCartItem(user.id, id, input, "web");
    return okResponse({ cart }, requestId, 200);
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
    const { id } = await context.params;
    const cart = await removeCartItem(user.id, id, "web");
    return okResponse({ cart }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
