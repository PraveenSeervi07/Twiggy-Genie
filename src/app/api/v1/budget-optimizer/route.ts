import { getCurrentUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  okResponse,
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { optimizeBudgetMeal } from "@/server/services/budget-optimizer-service";
import { getUserPreferences } from "@/server/services/preferences-service";
import { budgetOptimizerSchema } from "@/server/validation/differentiators";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await getCurrentUser();
    const rl = checkRateLimit(
      `budget-optimizer:${user?.id ?? getClientIp(request)}`,
      40,
      5 * 60 * 1000,
    );
    if (!rl.allowed) {
      return rateLimitedResponse(requestId, rl.retryAfterSeconds);
    }

    const input = await readValidatedJson(request, budgetOptimizerSchema);
    const prefs = user ? await getUserPreferences(user.id) : null;

    const result = await optimizeBudgetMeal(
      {
        ...input,
        city: input.city ?? prefs?.defaultCity ?? undefined,
      },
      prefs
        ? {
            dietaryPreference: prefs.dietaryPreference,
            excludeAllergens: prefs.allergenExclusions,
          }
        : null,
    );

    return okResponse(result, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
