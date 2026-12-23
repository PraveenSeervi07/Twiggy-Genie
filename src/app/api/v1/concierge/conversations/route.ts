import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse, readValidatedJson } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import {
  createConversation,
  listConversations,
} from "@/server/services/conversation-service";
import { createConversationSchema } from "@/server/validation/concierge";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const conversations = await listConversations(user.id);
    return okResponse({ conversations }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const input = await readValidatedJson(request, createConversationSchema);
    const conversation = await createConversation(user.id, input.title);
    return okResponse({ conversation }, requestId, 201);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
