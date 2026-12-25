import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { rateLimitedResponse } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  computeReliabilityTrend,
  DETERMINISTIC_EVAL_CASES,
  listRecentEvalRuns,
  runDeterministicEvalSuite,
} from "@/server/services/eval-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const rl = checkRateLimit(
      `evals:get:${user.id}:${getClientIp(request)}`,
      30,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const runs = await listRecentEvalRuns(10, user.id);
    const trend = computeReliabilityTrend(runs);

    return NextResponse.json(
      {
        casesCount: DETERMINISTIC_EVAL_CASES.length,
        runs,
        trend,
      },
      {
        headers: {
          "X-Request-Id": requestId,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(
      `evals:post:${user.id}:${getClientIp(request)}`,
      10,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const run = await runDeterministicEvalSuite(user.id);
    return NextResponse.json(
      { run },
      {
        status: 201,
        headers: {
          "X-Request-Id": requestId,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
