import { requireUser } from "@/server/auth/session";
import { getServerEnv } from "@/server/env";
import { AppError, createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { advanceOrderStatusDemo } from "@/server/services/order-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const env = getServerEnv();
    if (!env.ENABLE_DEMO_CONTROLS) {
      throw new AppError("NOT_FOUND", 404, "Endpoint not enabled.");
    }

    const user = await requireUser();
    const { id } = await context.params;
    const order = await advanceOrderStatusDemo(user.id, id);
    return okResponse({ order }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
