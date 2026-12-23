import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword, validatePassphrase } from "../src/server/auth/password";
import { seedCatalog } from "./seed-catalog";

const DEFAULT_DEMO_USER_NAME = "Twiggy Genie Demo Diner";

const emailSchema = z.string().trim().email();

export interface SeedResult {
  status: "seeded" | "skipped";
  reason?: string;
}

function loadLocalEnvIfPresent(): void {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) {
    return;
  }
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
}

export async function seedDemoUser(
  prisma: PrismaClient,
  rawEnv: NodeJS.ProcessEnv = process.env,
): Promise<SeedResult> {
  const rawEmail = rawEnv.DEMO_USER_EMAIL?.trim();
  const rawPassword = rawEnv.DEMO_USER_PASSWORD;
  const rawName = rawEnv.DEMO_USER_NAME?.trim();

  if (!rawPassword || rawPassword.trim().length === 0) {
    const reason =
      "DEMO_USER_PASSWORD is not set. Skipping demo user seed. To seed a local demo account, set DEMO_USER_EMAIL and a >=10-char DEMO_USER_PASSWORD in your local .env file.";
    console.log(`[seed] ${reason}`);
    return { status: "skipped", reason };
  }

  const passwordValidation = validatePassphrase(rawPassword);
  if (!passwordValidation.valid) {
    const reason = `DEMO_USER_PASSWORD does not meet passphrase policy (${passwordValidation.error ?? "invalid"}). Skipping demo user seed.`;
    console.log(`[seed] ${reason}`);
    return { status: "skipped", reason };
  }

  const emailResult = emailSchema.safeParse(rawEmail);
  if (!emailResult.success) {
    const reason =
      "DEMO_USER_EMAIL is missing or invalid. Skipping demo user seed. Set DEMO_USER_EMAIL and DEMO_USER_PASSWORD in your local .env file.";
    console.log(`[seed] ${reason}`);
    return { status: "skipped", reason };
  }

  const normalizedEmail = emailResult.data.toLowerCase();
  const displayName = rawName && rawName.length > 0 ? rawName : DEFAULT_DEMO_USER_NAME;
  const passwordHash = await hashPassword(rawPassword);

  await prisma.user.upsert({
    where: { email: normalizedEmail },
    create: {
      email: normalizedEmail,
      name: displayName,
      passwordHash,
      dietaryPreference: "veg",
      isDemoUser: true,
    },
    update: {
      name: displayName,
      passwordHash,
      dietaryPreference: "veg",
      isDemoUser: true,
    },
  });

  console.log("[seed] Demo user ensured (isDemoUser: true).");
  return { status: "seeded" };
}

async function main(): Promise<void> {
  loadLocalEnvIfPresent();
  const prisma = new PrismaClient({ log: ["error"] });
  try {
    await seedDemoUser(prisma, process.env);
    const catalogSummary = await seedCatalog(prisma);
    console.log(
      `[seed] Catalog ensured (${catalogSummary.restaurants} restaurants, ${catalogSummary.dishes} dishes, ${catalogSummary.allergens} allergen tags).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectExecution) {
  main().catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : typeof error;
    console.error("[seed] Failed:", { errorName });
    process.exitCode = 1;
  });
}
