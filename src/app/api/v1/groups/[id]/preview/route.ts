import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { previewGroupOrder } from "@/server/services/group-order-service";

export const dynamic = "force-dynamic";

const groupPreviewSchema = z
  .object({
    acknowledgeUnknownAllergens: z.boolean().default(false),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(`groups:preview:${user.id}:${getClientIp(request)}`, 20, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const { id } = await context.params;
    const input = await readValidatedJson(request, groupPreviewSchema);
    const preview = await previewGroupOrder(
      user.id,
      id,
      input.acknowledgeUnknownAllergens,
    );
    return okResponse({ preview }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
