import { getCurrentUser } from "@/server/auth/session";
import { AppError, createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { searchRestaurants } from "@/server/services/catalog-service";
import { getUserPreferences } from "@/server/services/preferences-service";
import { restaurantQuerySchema } from "@/server/validation/catalog";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const url = new URL(request.url);
    const rawParams = Object.fromEntries(url.searchParams.entries());
    const parsed = restaurantQuerySchema.safeParse(rawParams);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, "Invalid search parameters.", {
        fields: parsed.error.issues.map((i) => ({
          field: i.path.join(".") || "query",
          message: i.message,
        })),
      });
    }

    const user = await getCurrentUser();
    const profile = user
      ? await getUserPreferences(user.id).then((p) => ({
          dietaryPreference: p.dietaryPreference,
          excludeAllergens: p.allergenExclusions,
        }))
      : null;

    const result = await searchRestaurants(parsed.data, profile);
    return okResponse(result, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
