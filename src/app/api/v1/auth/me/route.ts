import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();

  try {
    const user = await requireUser();
    return okResponse({ user }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
