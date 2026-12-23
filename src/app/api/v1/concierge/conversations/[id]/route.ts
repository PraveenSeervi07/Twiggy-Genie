import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { okResponse } from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import {
  deleteConversation,
  getConversationWithMessages,
} from "@/server/services/conversation-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const conversation = await getConversationWithMessages(user.id, id);
    return okResponse({ conversation }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id } = await context.params;
    await deleteConversation(user.id, id);
    return okResponse({ deleted: true }, requestId, 200);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
