import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { rateLimitedResponse } from "@/server/http/json";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { authenticateMcpBearerToken } from "@/server/mcp/mcp-auth";
import { createTwiggyMcpServer } from "@/server/mcp/mcp-server";

export const dynamic = "force-dynamic";

async function handleMcpRequest(request: Request): Promise<Response> {
  const requestId = createRequestId();
  try {
    const principal = await authenticateMcpBearerToken(
      request.headers.get("authorization"),
    );

    const rl = checkRateLimit(
      `mcp:${principal.userId}:${getClientIp(request)}`,
      60,
      5 * 60 * 1000,
    );
    if (!rl.allowed) {
      return rateLimitedResponse(requestId, rl.retryAfterSeconds);
    }

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    const server = createTwiggyMcpServer(principal);
    await server.connect(transport);
    return await transport.handleRequest(request);
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  return handleMcpRequest(request);
}

export async function GET(request: Request) {
  return handleMcpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpRequest(request);
}
