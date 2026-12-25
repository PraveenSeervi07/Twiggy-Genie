import { requireUser } from "@/server/auth/session";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { getOrderById } from "@/server/services/order-service";

export const dynamic = "force-dynamic";

const TERMINAL_STATUSES = new Set(["delivered", "cancelled"]);
const STREAM_POLL_MS = 2_000;
const STREAM_MAX_MS = 60_000;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = createRequestId();

  try {
    const user = await requireUser();
    const { id } = await context.params;

    // Owner-scoped initial lookup; throws NOT_FOUND (404) if absent or owned by another user.
    const initialOrder = await getOrderById(user.id, id);

    const encoder = new TextEncoder();
    const startedAt = Date.now();
    let lastSignature = `${initialOrder.status}:${initialOrder.statusEvents.length}`;

    const stream = new ReadableStream({
      async start(controller) {
        let closed = false;
        const closeCleanly = () => {
          if (closed) return;
          closed = true;
          try {
            controller.close();
          } catch {
            // Already closed
          }
        };

        const sendEvent = (eventName: string, payload: unknown) => {
          if (closed) return;
          controller.enqueue(
            encoder.encode(
              `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`,
            ),
          );
        };

        request.signal.addEventListener("abort", closeCleanly);

        sendEvent("snapshot", {
          order: initialOrder,
          simulated: true,
          gpsAvailable: false,
          note: "Simulated status progression stream (not live courier GPS coordinates).",
        });

        if (TERMINAL_STATUSES.has(initialOrder.status)) {
          closeCleanly();
          return;
        }

        while (!closed && !request.signal.aborted && Date.now() - startedAt < STREAM_MAX_MS) {
          await new Promise((r) => setTimeout(r, STREAM_POLL_MS));
          if (closed || request.signal.aborted) break;

          try {
            const latest = await getOrderById(user.id, id);
            const sig = `${latest.status}:${latest.statusEvents.length}`;
            if (sig !== lastSignature) {
              lastSignature = sig;
              sendEvent("status_update", {
                order: latest,
                simulated: true,
                gpsAvailable: false,
              });
              if (TERMINAL_STATUSES.has(latest.status)) {
                closeCleanly();
                break;
              }
            } else {
              controller.enqueue(encoder.encode(": keepalive\n\n"));
            }
          } catch {
            sendEvent("error", {
              code: "STREAM_INTERRUPTED",
              message: "Temporary tracking interruption; reconnecting.",
            });
            closeCleanly();
            break;
          }
        }

        closeCleanly();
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
