import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  clearAllFoodMemory,
  createMemoryItemSchema,
  getFoodMemoryState,
  memoryConsentSchema,
  setFoodMemoryConsent,
  upsertFoodMemoryItem,
} from "@/server/services/food-memory-service";
import { z } from "zod";

const postMemorySchema = z.union([memoryConsentSchema, createMemoryItemSchema]);

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const rl = checkRateLimit(
      `memory:get:${user.id}:${getClientIp(request)}`,
      60,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const state = await getFoodMemoryState(user.id);
    return NextResponse.json(state, {
      headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
    });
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
      `memory:post:${user.id}:${getClientIp(request)}`,
      30,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const input = await readValidatedJson(request, postMemorySchema);
    if ("consent" in input) {
      const state = await setFoodMemoryConsent(user.id, input.consent);
      return NextResponse.json(state, {
      headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
    });
    }

    const item = await upsertFoodMemoryItem(user.id, input);
    return NextResponse.json(
      { item },
      {
        status: 201,
        headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const rl = checkRateLimit(
      `memory:delete:${user.id}:${getClientIp(request)}`,
      20,
      5 * 60 * 1000,
    );
    if (!rl.allowed) return rateLimitedResponse(requestId, rl.retryAfterSeconds);

    const deletedCount = await clearAllFoodMemory(user.id);
    return NextResponse.json(
      { deletedCount },
      { headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
