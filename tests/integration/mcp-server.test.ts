import { beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import { authenticateMcpBearerToken, createMcpApiToken } from "@/server/mcp/mcp-auth";
import { invokeConfiguredRemoteMcpTool } from "@/server/mcp/remote-mcp-client";
import { POST as mcpPost } from "@/app/api/mcp/route";

let userId = "";
let rawToken = "";

beforeAll(async () => {
  const passwordHash = await hashPassword("McpTestPass#2026");
  const user = await prisma.user.upsert({
    where: { email: "mcp-test@twiggy.test" },
    update: { dietaryPreference: "veg", defaultCity: "bengaluru" },
    create: {
      email: "mcp-test@twiggy.test",
      name: "MCP Test User",
      passwordHash,
      dietaryPreference: "veg",
      defaultCity: "bengaluru",
    },
  });
  userId = user.id;

  const created = await createMcpApiToken(userId, "Vitest MCP Token");
  rawToken = created.rawToken;
});

describe("remote MCP server & client integration", () => {
  it("rejects missing or invalid Bearer tokens", async () => {
    await expect(authenticateMcpBearerToken(null)).rejects.toThrow(/Missing Bearer token/i);
    await expect(authenticateMcpBearerToken("Bearer invalid_short")).rejects.toThrow(/Invalid Bearer token/i);

    const req = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const res = await mcpPost(req);
    expect(res.status).toBe(401);
  });

  it("lists the exact 8 MCP tools and executes search_restaurants over Streamable HTTP", async () => {
    const listReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${rawToken}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
      }),
    });
    const listRes = await mcpPost(listReq);
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    const names = (listJson.result?.tools ?? []).map((t) => t.name).sort();
    expect(names).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "view_cart",
    ]);

    const callReq = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${rawToken}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "search_restaurants",
          arguments: { city: "bengaluru", limit: 2 },
        },
      }),
    });
    const callRes = await mcpPost(callReq);
    expect(callRes.status).toBe(200);
    const callJson = (await callRes.json()) as {
      result?: { content?: Array<{ text?: string }>; isError?: boolean };
    };
    expect(callJson.result?.isError).not.toBe(true);
    expect(callJson.result?.content?.[0]?.text).toContain("items");
  });

  it("enforces allowlisting and timeout/connection failure handling on remote MCP client", async () => {
    process.env.REMOTE_MCP_SERVERS_JSON = JSON.stringify([
      {
        id: "partner-1",
        url: "https://mcp.example.com/api/mcp",
        allowedTools: ["search_restaurants"],
      },
    ]);

    await expect(
      invokeConfiguredRemoteMcpTool({
        userId,
        serverId: "partner-1",
        toolName: "confirm_high_value",
        args: {},
      }),
    ).rejects.toThrow(/not allowlisted/i);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(
      invokeConfiguredRemoteMcpTool({
        userId,
        serverId: "partner-1",
        toolName: "search_restaurants",
        args: { city: "bengaluru" },
      }),
    ).rejects.toThrow(/failed or timed out/i);
    fetchSpy.mockRestore();
  });
});
