import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { rateLimitedResponse } from "@/server/http/json";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { getUserActivityTimeline } from "@/server/services/activity-timeline-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const rl = checkRateLimit(
      `concierge:timeline:${user.id}:${getClientIp(request)}`,
      60,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const events = await getUserActivityTimeline(user.id, 30);
    return NextResponse.json(
      { events },
      { headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
