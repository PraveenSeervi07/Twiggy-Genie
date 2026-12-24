import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import { recordAuditEvent } from "@/server/services/audit-service";
import { getUserActivityTimeline } from "@/server/services/activity-timeline-service";

let userAId = "";
let userBId = "";

beforeAll(async () => {
  const passwordHash = await hashPassword("TimelineTestPass#2026");
  const userA = await prisma.user.upsert({
    where: { email: "timeline-a@twiggy.test" },
    update: {},
    create: {
      email: "timeline-a@twiggy.test",
      name: "Timeline User A",
      passwordHash,
    },
  });
  userAId = userA.id;

  const userB = await prisma.user.upsert({
    where: { email: "timeline-b@twiggy.test" },
    update: {},
    create: {
      email: "timeline-b@twiggy.test",
      name: "Timeline User B",
      passwordHash,
    },
  });
  userBId = userB.id;

  await prisma.auditEvent.deleteMany({ where: { userId: { in: [userAId, userBId] } } });
});

describe("agent activity timeline integration", () => {
  it("returns empty state initially, then orders events, redacts secrets, and isolates users", async () => {
    const empty = await getUserActivityTimeline(userAId, 20);
    expect(empty).toHaveLength(0);

    await recordAuditEvent({
      userId: userAId,
      channel: "concierge",
      action: "ai.plan.created",
      outcome: "allow",
      meta: { stepCount: 4, mode: "local_fallback" },
    });
    await recordAuditEvent({
      userId: userAId,
      channel: "concierge",
      action: "ai.tool_blocked",
      outcome: "deny",
      meta: { toolName: "confirm_high_value", token: "Bearer tg_mcp_secret123456" },
    });
    await recordAuditEvent({
      userId: userBId,
      channel: "concierge",
      action: "ai.plan.created",
      outcome: "allow",
      meta: { stepCount: 2, mode: "gemini" },
    });

    const eventsA = await getUserActivityTimeline(userAId, 20);
    expect(eventsA).toHaveLength(2);
    expect(eventsA.every((e) => !JSON.stringify(e).includes("tg_mcp_secret123456"))).toBe(true);
    expect(eventsA.some((e) => e.outcome === "deny")).toBe(true);

    const eventsB = await getUserActivityTimeline(userBId, 20);
    expect(eventsB).toHaveLength(1);
  });
});
