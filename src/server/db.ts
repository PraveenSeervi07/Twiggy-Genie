import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Ensures Neon pooled (`-pooler`) PostgreSQL URLs include `pgbouncer=true` so
 * Prisma disables prepared statement caching under transaction pooling.
 */
export function normalizePoolerDatabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!/^postgres(ql)?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname.includes("-pooler.") &&
      !parsed.searchParams.has("pgbouncer")
    ) {
      parsed.searchParams.set("pgbouncer", "true");
      return parsed.toString();
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

function createPrismaClient(): PrismaClient {
  const rawUrl = process.env.DATABASE_URL;
  const normalizedUrl = rawUrl ? normalizePoolerDatabaseUrl(rawUrl) : undefined;
  const useNormalizedDatasource =
    Boolean(normalizedUrl) && normalizedUrl !== rawUrl?.trim();

  return new PrismaClient({
    ...(useNormalizedDatasource
      ? { datasources: { db: { url: normalizedUrl } } }
      : {}),
    // Keep logs strictly minimal so password hashes, tokens, or query parameters are never emitted.
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createPrismaClient();

/**
 * Interactive transaction options tuned for remote PostgreSQL / Neon serverless
 * network RTT so multi-query transactions do not expire at Prisma's 5s default.
 */
export const INTERACTIVE_TX_OPTIONS = {
  maxWait: 10_000,
  timeout: 25_000,
} as const;

globalForPrisma.prisma = prisma;
