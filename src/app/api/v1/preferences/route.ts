import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, readValidatedJson } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import {
  getUserPreferences,
  updateUserPreferences,
} from "@/server/services/preferences-service";
import { updatePreferencesSchema } from "@/server/validation/preferences";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();

  try {
    const user = await requireUser();
    const preferences = await getUserPreferences(user.id);
    return okResponse({ preferences }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const input = await readValidatedJson(request, updatePreferencesSchema);
    const preferences = await updateUserPreferences(user.id, input);
    return okResponse({ preferences }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
