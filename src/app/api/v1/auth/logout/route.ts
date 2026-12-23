import { clearSessionCookie, readSessionCookie } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { logoutSession } from "@/server/services/auth-service";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);

    const rawToken = await readSessionCookie();
    await logoutSession(rawToken);

    const response = okResponse({ signedOut: true }, requestId, 200);
    clearSessionCookie(response);
    return response;
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
