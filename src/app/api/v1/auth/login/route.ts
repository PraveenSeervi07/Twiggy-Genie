import { setSessionCookie } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { loginUser } from "@/server/services/auth-service";
import { loginSchema } from "@/server/validation/auth";

const LOGIN_LIMIT = 15;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const limitResult = checkRateLimit(
      `auth:login:${ip}`,
      LOGIN_LIMIT,
      LOGIN_WINDOW_MS,
    );
    if (!limitResult.allowed) {
      return rateLimitedResponse(requestId, limitResult.retryAfterSeconds);
    }

    const input = await readValidatedJson(request, loginSchema);
    const result = await loginUser(input);

    const response = okResponse(
      { user: result.user, redirectTo: result.redirectTo },
      requestId,
      200,
    );
    setSessionCookie(response, result.sessionToken, result.expiresAt);
    return response;
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
