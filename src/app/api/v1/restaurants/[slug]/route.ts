import { getCurrentUser } from "@/server/auth/session";
import { AppError, createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { getRestaurantMenuBySlug } from "@/server/services/catalog-service";
import { getUserPreferences } from "@/server/services/preferences-service";
import { menuQuerySchema } from "@/server/validation/catalog";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const requestId = createRequestId();

  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const rawParams = Object.fromEntries(url.searchParams.entries());
    const parsed = menuQuerySchema.safeParse(rawParams);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, "Invalid menu filter parameters.", {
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

    const result = await getRestaurantMenuBySlug(slug, parsed.data, profile);
    return okResponse(result, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
