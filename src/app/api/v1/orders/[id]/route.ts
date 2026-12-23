import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { getOrderById } from "@/server/services/order-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();

  try {
    const user = await requireUser();
    const { id } = await context.params;
    const order = await getOrderById(user.id, id);
    return okResponse({ order }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
