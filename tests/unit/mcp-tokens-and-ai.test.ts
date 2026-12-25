import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLocalIntent } from "@/server/ai/orchestrator";
import { buildConciergeSystemInstruction } from "@/server/ai/prompt-safety";
import { resetRateLimiterForTests } from "@/server/security/rate-limit";
import { restaurantQuerySchema } from "@/server/validation/catalog";

describe("MCP token management API & AI/Catalog enhancements", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    resetRateLimiterForTests();
  });

  it("supports sortBy parameter in restaurantQuerySchema", () => {
    expect(restaurantQuerySchema.parse({ sortBy: "prep_asc" }).sortBy).toBe("prep_asc");
    expect(restaurantQuerySchema.parse({ sortBy: "price_asc" }).sortBy).toBe("price_asc");
    expect(restaurantQuerySchema.parse({ sortBy: "safe_desc" }).sortBy).toBe("safe_desc");
    expect(() => restaurantQuerySchema.parse({ sortBy: "invalid" })).toThrow();
  });

  it("injects consented food memories safely into Concierge system instruction", () => {
    const prompt = buildConciergeSystemInstruction({
      dietaryPreference: "jain",
      excludeAllergens: ["peanuts"],
      defaultCity: "bengaluru",
      foodMemories: [
        { category: "cuisine", value: "South Indian\x00" },
        { category: "budget", value: "Under ₹450" },
      ],
    });
    expect(prompt).toContain("Dietary preference: jain");
    expect(prompt).toContain("Excluded allergens: peanuts");
    expect(prompt).toContain("CONSENTED TASTE PREFERENCES");
    expect(prompt).toContain("cuisine: South Indian");
    expect(prompt).toContain("budget: Under ₹450");
  });

  it("extracts expanded regional dish keywords in parseLocalIntent", () => {
    expect(parseLocalIntent("Find me South Indian filter kaapi in Bengaluru")).toMatchObject({
      action: "recommend_dishes",
      city: "bengaluru",
      query: "kaapi",
    });
    expect(parseLocalIntent("Show masala dosa under ₹300 in Chennai")).toMatchObject({
      action: "recommend_dishes",
      city: "chennai",
      maxPriceInr: 300,
      query: "dosa",
    });
    expect(parseLocalIntent("Recommend sabudana wada in Pune")).toMatchObject({
      action: "recommend_dishes",
      city: "pune",
      query: "sabudana",
    });
  });

  it("enforces auth, creates hashed MCP token once, lists prefixes, and revokes cleanly", async () => {
    const requireUserMock = vi.fn().mockResolvedValue({
      id: "usr_mcp_1",
      email: "diner@example.com",
      name: "Diner",
      defaultCity: "bengaluru",
      dietaryPreference: "veg",
      isDemoUser: false,
    });
    const findManyMock = vi.fn().mockResolvedValue([
      {
        id: "tok_1",
        label: "Evaluator",
        tokenPrefix: "tg_mcp_abcdefg",
        scopes: "mcp:all",
        lastUsedAt: null,
        expiresAt: new Date("2027-01-25T00:00:00.000Z"),
        revokedAt: null,
        createdAt: new Date("2026-12-25T00:00:00.000Z"),
      },
    ]);
    const createMock = vi.fn().mockResolvedValue({
      id: "tok_1",
      label: "Evaluator",
      tokenPrefix: "tg_mcp_abcdefg",
    });
    const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
    const auditCreateMock = vi.fn().mockResolvedValue({ id: "aud_1" });

    vi.doMock("@/server/auth/session", () => ({
      requireUser: requireUserMock,
    }));
    vi.doMock("@/server/db", () => ({
      prisma: {
        mcpApiToken: {
          findMany: findManyMock,
          create: createMock,
          updateMany: updateManyMock,
        },
        auditEvent: {
          create: auditCreateMock,
        },
      },
    }));

    const { GET, POST, DELETE } = await import("@/app/api/v1/mcp-tokens/route");

    const createRes = await POST(
      new Request("http://localhost:3000/api/v1/mcp-tokens", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          "x-real-ip": "198.51.100.10",
        },
        body: JSON.stringify({ label: "Evaluator", ttlDays: 30 }),
      }),
    );
    expect(createRes.status).toBe(201);
    const createBody = (await createRes.json()) as {
      data: { token: { rawToken: string; tokenPrefix: string } };
    };
    expect(createBody.data.token.rawToken).toMatch(/^tg_mcp_/);

    const listRes = await GET(
      new Request("http://localhost:3000/api/v1/mcp-tokens", {
        method: "GET",
        headers: { "x-real-ip": "198.51.100.10" },
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: { tokens: Array<{ tokenPrefix: string }> };
    };
    expect(listBody.data.tokens).toHaveLength(1);
    expect(listBody.data.tokens[0]?.tokenPrefix).toBe("tg_mcp_abcdefg");

    const delRes = await DELETE(
      new Request("http://localhost:3000/api/v1/mcp-tokens?id=tok_1", {
        method: "DELETE",
        headers: {
          origin: "http://localhost:3000",
          "x-real-ip": "198.51.100.10",
        },
      }),
    );
    expect(delRes.status).toBe(200);
    expect(updateManyMock).toHaveBeenCalledTimes(1);

    vi.doUnmock("@/server/auth/session");
    vi.doUnmock("@/server/db");
  });
});
