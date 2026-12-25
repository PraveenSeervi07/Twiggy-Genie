import { describe, expect, it } from "vitest";
import { okResponse, rateLimitedResponse } from "@/server/http/json";

describe("HTTP security response headers", () => {
  it("sets Cache-Control: no-store on API okResponse", () => {
    const res = okResponse({ ok: true }, "req-1", 200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("sets bounded Retry-After on rateLimitedResponse", () => {
    const res = rateLimitedResponse("req-2", 0.2);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("1");
  });
});
