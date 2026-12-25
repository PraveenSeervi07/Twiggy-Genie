import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import {
  rateLimitedResponse,
  readValidatedJson,
} from "@/server/http/json";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { runConciergeTurn, type ConciergeCard } from "@/server/ai/orchestrator";
import {
  appendMessage,
  createConversation,
  getConversationWithMessages,
} from "@/server/services/conversation-service";
import { sendMessageSchema } from "@/server/validation/concierge";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);
    const user = await requireUser();

    const rl = checkRateLimit(
      `concierge:messages:${user.id}:${getClientIp(request)}`,
      30,
      5 * 60 * 1000,
    );
    if (!rl.allowed) {
      return rateLimitedResponse(requestId, rl.retryAfterSeconds);
    }

    const input = await readValidatedJson(request, sendMessageSchema);

    let conversationId = input.conversationId;
    let history: Array<{ role: "user" | "assistant"; content: string }> = [];
    let priorCards: ConciergeCard[] = [];

    if (conversationId) {
      const existing = await getConversationWithMessages(user.id, conversationId);
      history = existing.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-10)
        .map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        }));
      priorCards = existing.messages
        .filter((m) => m.role === "assistant" && Array.isArray(m.cards))
        .slice(-4)
        .flatMap((m) => m.cards as ConciergeCard[]);
    } else {
      const created = await createConversation(user.id, input.message.slice(0, 60));
      conversationId = created.id;
    }

    await appendMessage({
      userId: user.id,
      conversationId,
      role: "user",
      content: input.message,
    });

    const encoder = new TextEncoder();
    const resolvedConversationId = conversationId;
    const turnIdempotencyKey = input.idempotencyKey ?? requestId;

    const stream = new ReadableStream({
      async start(controller) {
        const sendSse = (payload: unknown) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        };

        sendSse({
          type: "meta",
          conversationId: resolvedConversationId,
          requestId,
        });

        try {
          const result = await runConciergeTurn({
            userId: user.id,
            conversationId: resolvedConversationId,
            message: input.message,
            history,
            priorCards,
            idempotencyKey: turnIdempotencyKey,
            onEvent: (event) => {
              sendSse(event);
            },
          });

          await appendMessage({
            userId: user.id,
            conversationId: resolvedConversationId,
            role: "assistant",
            content:
              result.content ||
              (result.interrupted
                ? "Response interrupted before completion."
                : "No response generated."),
            mode: result.mode,
            toolTrace: result.toolTrace,
            cards: result.cards,
          });
        } catch {
          sendSse({
            type: "error",
            code: "INTERNAL_ERROR",
            message: "Unable to process concierge request right now.",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-cache, no-transform",
        Connection: "keep-alive",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
