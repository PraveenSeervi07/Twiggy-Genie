import { z } from "zod";
import { AppError } from "@/server/errors";
import { recordAuditEvent } from "@/server/services/audit-service";
import { redactForTrace, wrapUntrustedToolPayload } from "@/server/ai/prompt-safety";
import { isAllowedToolName } from "@/server/ai/tool-contracts";

const remoteServerConfigSchema = z.object({
  id: z.string().min(1).max(64),
  url: z.string().url(),
  allowedTools: z.array(z.string().min(1)).max(20),
  authHeaderEnv: z.string().min(1).optional(),
});

export type RemoteMcpServerConfig = z.infer<typeof remoteServerConfigSchema>;

export function loadConfiguredRemoteMcpServers(): RemoteMcpServerConfig[] {
  const raw = process.env.REMOTE_MCP_SERVERS_JSON;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    const list = z.array(remoteServerConfigSchema).parse(parsed);
    return list.filter((srv) => {
      const u = new URL(srv.url);
      return u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1";
    });
  } catch {
    return [];
  }
}

export async function invokeConfiguredRemoteMcpTool(params: {
  userId: string;
  serverId: string;
  toolName: string;
  args: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<Record<string, unknown>> {
  const servers = loadConfiguredRemoteMcpServers();
  const server = servers.find((s) => s.id === params.serverId);
  if (!server) {
    throw new AppError("NOT_FOUND", 404, "Configured remote MCP server not found.");
  }
  if (!isAllowedToolName(params.toolName) || !server.allowedTools.includes(params.toolName)) {
    await recordAuditEvent({
      userId: params.userId,
      channel: "mcp",
      action: "mcp.remote_call",
      outcome: "deny",
      meta: { serverId: params.serverId, toolName: params.toolName },
    });
    throw new AppError("TOOL_NOT_ALLOWED", 403, `Tool '${params.toolName}' is not allowlisted.`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 8_000);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (server.authHeaderEnv && process.env[server.authHeaderEnv]) {
      headers.Authorization = `Bearer ${process.env[server.authHeaderEnv]}`;
    }

    const res = await fetch(server.url, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: `remote_${Date.now()}`,
        method: "tools/call",
        params: { name: params.toolName, arguments: params.args },
      }),
    });

    if (!res.ok) {
      throw new AppError("TOOL_EXECUTION_FAILED", 502, `Remote MCP server returned ${res.status}.`);
    }

    const json = (await res.json()) as unknown;
    await recordAuditEvent({
      userId: params.userId,
      channel: "mcp",
      action: "mcp.remote_call",
      outcome: "allow",
      meta: { serverId: params.serverId, toolName: params.toolName },
    });

    return wrapUntrustedToolPayload(params.toolName, json);
  } catch (err) {
    await recordAuditEvent({
      userId: params.userId,
      channel: "mcp",
      action: "mcp.remote_call",
      outcome: "error",
      meta: {
        serverId: params.serverId,
        toolName: params.toolName,
        reason: redactForTrace(err instanceof Error ? err.message : "unknown"),
      },
    });
    if (err instanceof AppError) throw err;
    throw new AppError("TOOL_EXECUTION_FAILED", 502, "Remote MCP server request failed or timed out.");
  } finally {
    clearTimeout(timer);
  }
}
