import { CITIES, type City } from "@/lib/domain/catalog";
import { getCurrentUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { getContextualFoodSummary } from "@/server/services/context-suggestions-service";
import { getUserPreferences } from "@/server/services/preferences-service";
import { recommendDishes } from "@/server/services/recommendation-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const url = new URL(request.url);
    const rawCity = url.searchParams.get("city")?.trim().toLowerCase();
    const explicitCity =
      rawCity && (CITIES as readonly string[]).includes(rawCity)
        ? (rawCity as City)
        : undefined;

    const user = await getCurrentUser();
    const prefs = user ? await getUserPreferences(user.id) : null;
    const targetCity = explicitCity ?? prefs?.defaultCity ?? "bengaluru";

    const [contextSummary, recommendations] = await Promise.all([
      getContextualFoodSummary({ city: targetCity }),
      recommendDishes(
        {
          city: targetCity,
          maxPriceInr: prefs?.defaultBudgetInr ?? undefined,
          openOnly: true,
          limit: 3,
        },
        prefs
          ? {
              dietaryPreference: prefs.dietaryPreference,
              excludeAllergens: prefs.allergenExclusions,
            }
          : null,
      ),
    ]);

    return okResponse(
      {
        context: contextSummary,
        picks: recommendations.items,
      },
      requestId,
      200,
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
