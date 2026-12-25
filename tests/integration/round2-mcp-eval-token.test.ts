import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { hashMcpToken } from "@/server/mcp/mcp-auth";
import { POST as evalTokenPost } from "@/app/api/eval/token/route";
import {
  DELETE as mcpDelete,
  GET as mcpGet,
  POST as mcpPost,
} from "@/app/mcp/route";

const createdUserIds: string[] = [];

async function registerCreatedUserByToken(rawToken: string): Promise<string> {
  const tokenRecord = await prisma.mcpApiToken.findUnique({
    where: { tokenHash: hashMcpToken(rawToken) },
    select: { userId: true },
  });
  if (tokenRecord?.userId) {
    createdUserIds.push(tokenRecord.userId);
    return tokenRecord.userId;
  }
  throw new Error("Expected McpApiToken to be persisted for issued token.");
}

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
});

describe("India AI Open Round 2: /mcp endpoint & POST /api/eval/token", () => {
  it("validates POST /api/eval/token schema and rejects malformed or missing fields", async () => {
    const missingFieldReq = new Request("http://localhost:3000/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diet: "veg", allergens: ["peanuts"], city: "bengaluru" }),
    });
    const missingRes = await evalTokenPost(missingFieldReq);
    expect(missingRes.status).toBe(400);

    const badDietReq = new Request("http://localhost:3000/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "keto",
        allergens: [],
        city: "bengaluru",
        budget: 500,
      }),
    });
    const badDietRes = await evalTokenPost(badDietReq);
    expect(badDietRes.status).toBe(400);

    const badBudgetReq = new Request("http://localhost:3000/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "veg",
        allergens: [],
        city: "bengaluru",
        budget: -100,
      }),
    });
    const badBudgetRes = await evalTokenPost(badBudgetReq);
    expect(badBudgetRes.status).toBe(400);
  });

  it("creates an isolated user + profile via POST /api/eval/token and exposes only { token }", async () => {
    const req = new Request("http://localhost:3000/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "nonveg",
        allergens: ["peanuts", "dairy"],
        city: "Mumbai",
        budget: 650,
      }),
    });

    const res = await evalTokenPost(req);
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(["token"]);
    expect(typeof body.token).toBe("string");
    expect((body.token as string).startsWith("tg_mcp_")).toBe(true);

    const userId = await registerCreatedUserByToken(body.token as string);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { allergenExclusions: true },
    });
    expect(user).not.toBeNull();
    expect(user?.dietaryPreference).toBe("non_veg");
    expect(user?.defaultCity).toBe("mumbai");
    expect(user?.defaultBudgetPaise).toBe(65_000);
    expect(user?.allergenExclusions.map((a) => a.allergen).sort()).toEqual([
      "dairy",
      "peanuts",
    ]);
  }, 90_000);

  it("enforces Bearer auth on /mcp across POST, GET, and DELETE", async () => {
    for (const handler of [mcpPost, mcpGet, mcpDelete]) {
      const unauthReq = new Request("http://localhost:3000/mcp", {
        method: handler === mcpGet ? "GET" : handler === mcpDelete ? "DELETE" : "POST",
      });
      const res = await handler(unauthReq);
      expect(res.status).toBe(401);
    }

    const badBearerReq = new Request("http://localhost:3000/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer tg_mcp_invalid_token_1234567890",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const badRes = await mcpPost(badBearerReq);
    expect(badRes.status).toBe(401);
  }, 90_000);

  it("authenticates eval token on /mcp, lists exact 8 tools with schemas, and isolates user carts", async () => {
    const tokenRes1 = await evalTokenPost(
      new Request("http://localhost:3000/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diet: "jain",
          allergens: ["peanuts"],
          city: "bengaluru",
          budget: 500,
        }),
      }),
    );
    expect(tokenRes1.status).toBe(201);
    const { token: token1 } = (await tokenRes1.json()) as { token: string };
    await registerCreatedUserByToken(token1);

    const tokenRes2 = await evalTokenPost(
      new Request("http://localhost:3000/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diet: "veg",
          allergens: [],
          city: "delhi",
          budget: 800,
        }),
      }),
    );
    expect(tokenRes2.status).toBe(201);
    const { token: token2 } = (await tokenRes2.json()) as { token: string };
    await registerCreatedUserByToken(token2);

    const listRes = await mcpPost(
      new Request("http://localhost:3000/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      result?: {
        tools?: Array<{ name: string; inputSchema?: Record<string, unknown> }>;
      };
    };
    const tools = listJson.result?.tools ?? [];
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "view_cart",
    ]);
    for (const t of tools) {
      expect(t.inputSchema).toBeDefined();
      expect(t.inputSchema?.type).toBe("object");
    }

    // Add a safe Jain Bengaluru dish to user 1's cart via /mcp
    const dish = await prisma.dish.findFirst({
      where: {
        isAvailable: true,
        dietaryType: "jain",
        containsOnionGarlic: false,
        allergenConfidence: "verified",
        allergens: { none: { allergen: "peanuts" } },
        restaurant: { isOpen: true, city: "bengaluru" },
      },
      select: { id: true },
    });
    expect(dish).not.toBeNull();

    const addRes = await mcpPost(
      new Request("http://localhost:3000/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "add_to_cart",
            arguments: { dishId: dish!.id, quantity: 1 },
          },
        }),
      }),
    );
    expect(addRes.status).toBe(200);

    // User 2's cart must remain completely isolated (empty)
    const viewCart2Res = await mcpPost(
      new Request("http://localhost:3000/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${token2}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "view_cart", arguments: {} },
        }),
      }),
    );
    expect(viewCart2Res.status).toBe(200);
    const viewCart2Json = (await viewCart2Res.json()) as {
      result?: { content?: Array<{ text?: string }> };
    };
    const parsedCart2 = JSON.parse(
      viewCart2Json.result?.content?.[0]?.text ?? "{}",
    ) as { itemCount?: number };
    expect(parsedCart2.itemCount).toBe(0);
  }, 90_000);
});
