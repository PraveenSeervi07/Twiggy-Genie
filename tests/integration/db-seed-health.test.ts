import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { verifyPassword } from "@/server/auth/password";
import { seedDemoUser } from "../../prisma/seed";

const EXPECTED_TABLES = [
  "User",
  "UserAllergenExclusion",
  "Session",
  "McpApiToken",
  "Restaurant",
  "Dish",
  "DishAllergen",
  "Cart",
  "CartItem",
  "OrderConfirmation",
  "Order",
  "OrderItem",
  "OrderStatusEvent",
  "Conversation",
  "Message",
  "EvalCase",
  "EvalRun",
  "EvalResult",
  "AuditEvent",
  "AiIdempotencyRecord",
  "AgentTaskPlan",
  "AgentTaskStep",
  "FoodMemoryItem",
] as const;

describe("database baseline migration, demo seed & /api/health", () => {
  let tempDir: string;
  let tempDbPath: string;
  let databaseUrl: string;
  let prisma: PrismaClient;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeAll(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "twiggy-genie-test-"));
    tempDbPath = path.join(tempDir, "baseline.db");
    databaseUrl = `file:${tempDbPath}`;

    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
    });

    prisma = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
      log: ["error"],
    });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("creates all 19 baseline tables via prisma migrate deploy", async () => {
    const rows = await prisma.$queryRaw<Array<{ name: string }>>`
      SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma_%'
    `;
    const tableNames = new Set(rows.map((row) => row.name));

    for (const table of EXPECTED_TABLES) {
      expect(tableNames.has(table), `Expected table ${table} to exist`).toBe(true);
    }
    expect(tableNames.size).toBe(EXPECTED_TABLES.length);
  });

  it("enforces unique constraints on User.email and Order.confirmationIdRef", async () => {
    const user = await prisma.user.create({
      data: {
        email: "unique-check@twiggygenie.local",
        name: "Unique Tester",
        passwordHash: "scrypt$16384$8$1$00000000000000000000000000000000$" + "0".repeat(128),
      },
    });

    await expect(
      prisma.user.create({
        data: {
          email: "unique-check@twiggygenie.local",
          name: "Duplicate Tester",
          passwordHash: "scrypt$16384$8$1$00000000000000000000000000000000$" + "0".repeat(128),
        },
      }),
    ).rejects.toThrow();

    const restaurant = await prisma.restaurant.create({
      data: {
        slug: "constraint-check-kitchen",
        name: "Constraint Check Kitchen",
        city: "bengaluru",
        locality: "Indiranagar",
        cuisineTags: JSON.stringify(["south_indian"]),
        description: "Test fixture restaurant for unique constraint verification.",
        rating: 4.5,
        avgPrepMinutes: 25,
        priceTier: 2,
        dataProvenance: "integration_test_fixture",
      },
    });

    const confirmation = await prisma.orderConfirmation.create({
      data: {
        userId: user.id,
        tokenHash: "tok_hash_unique_test_1",
        cartSnapshotHash: "cart_hash_1",
        restaurantId: restaurant.id,
        subtotalPaise: 50000,
        taxPaise: 2500,
        packagingFeePaise: 2000,
        deliveryFeePaise: 3000,
        totalPaise: 57500,
        safetySummaryJson: "{}",
        expiresAt: new Date(Date.now() + 600_000),
      },
    });

    await prisma.order.create({
      data: {
        orderNumber: "TG-TEST-000001",
        userId: user.id,
        restaurantId: restaurant.id,
        confirmationIdRef: confirmation.id,
        subtotalPaise: 50000,
        taxPaise: 2500,
        packagingFeePaise: 2000,
        deliveryFeePaise: 3000,
        totalPaise: 57500,
        estimatedMinutes: 30,
      },
    });

    await expect(
      prisma.order.create({
        data: {
          orderNumber: "TG-TEST-000002",
          userId: user.id,
          restaurantId: restaurant.id,
          confirmationIdRef: confirmation.id,
          subtotalPaise: 50000,
          taxPaise: 2500,
          packagingFeePaise: 2000,
          deliveryFeePaise: 3000,
          totalPaise: 57500,
          estimatedMinutes: 30,
        },
      }),
    ).rejects.toThrow();
  });

  it("skips demo user seeding gracefully when DEMO_USER_PASSWORD is unset or too short", async () => {
    const skippedUnset = await seedDemoUser(prisma, {
      NODE_ENV: "test",
      DEMO_USER_EMAIL: "demo@twiggygenie.local",
      DEMO_USER_PASSWORD: "",
    });
    expect(skippedUnset.status).toBe("skipped");

    const skippedShort = await seedDemoUser(prisma, {
      NODE_ENV: "test",
      DEMO_USER_EMAIL: "demo@twiggygenie.local",
      DEMO_USER_PASSWORD: "short",
    });
    expect(skippedShort.status).toBe("skipped");

    const demoCount = await prisma.user.count({ where: { isDemoUser: true } });
    expect(demoCount).toBe(0);
  });

  it("creates and idempotently updates a non-privileged demo user with scrypt hash", async () => {
    const firstPassword = "local-demo-passphrase-one";
    const secondPassword = "local-demo-passphrase-two";

    const firstResult = await seedDemoUser(prisma, {
      NODE_ENV: "test",
      DEMO_USER_EMAIL: "Demo@TwiggyGenie.Local",
      DEMO_USER_PASSWORD: firstPassword,
      DEMO_USER_NAME: "Demo Diner",
    });
    expect(firstResult.status).toBe("seeded");

    const created = await prisma.user.findUnique({
      where: { email: "demo@twiggygenie.local" },
    });
    expect(created).not.toBeNull();
    expect(created?.isDemoUser).toBe(true);
    expect(created?.dietaryPreference).toBe("veg");
    expect(created?.passwordHash).not.toBe(firstPassword);
    expect(created?.passwordHash).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(await verifyPassword(firstPassword, created?.passwordHash ?? "")).toBe(true);

    const secondResult = await seedDemoUser(prisma, {
      NODE_ENV: "test",
      DEMO_USER_EMAIL: "demo@twiggygenie.local",
      DEMO_USER_PASSWORD: secondPassword,
      DEMO_USER_NAME: "Demo Diner Updated",
    });
    expect(secondResult.status).toBe("seeded");

    const demoCount = await prisma.user.count({ where: { isDemoUser: true } });
    expect(demoCount).toBe(1);

    const updated = await prisma.user.findUnique({
      where: { email: "demo@twiggygenie.local" },
    });
    expect(updated?.name).toBe("Demo Diner Updated");
    expect(await verifyPassword(secondPassword, updated?.passwordHash ?? "")).toBe(true);
    expect(await verifyPassword(firstPassword, updated?.passwordHash ?? "")).toBe(false);
  });

  it("returns 200 { status: 'ok', db: 'up', aiMode } from GET /api/health with zero secret leakage", async () => {
    process.env.DATABASE_URL = databaseUrl;
    process.env.GEMINI_API_KEY = "AIzaTestFakeSecretDoNotLeak12345";

    vi.resetModules();
    const getGlobalPrisma = () =>
      (globalThis as unknown as { prisma?: PrismaClient }).prisma;
    const clearGlobalPrisma = async () => {
      await getGlobalPrisma()?.$disconnect();
      delete (globalThis as unknown as { prisma?: PrismaClient }).prisma;
    };
    await clearGlobalPrisma();

    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    const text = await response.text();
    const payload = JSON.parse(text) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(Object.keys(payload).sort()).toEqual(["aiMode", "db", "status"]);
    expect(payload).toEqual({
      status: "ok",
      db: "up",
      aiMode: "gemini",
    });
    expect(text).not.toContain("AIzaTestFakeSecretDoNotLeak12345");
    expect(text).not.toContain("DATABASE_URL");
    expect(text).not.toContain(tempDbPath);

    await clearGlobalPrisma();
  });
});
