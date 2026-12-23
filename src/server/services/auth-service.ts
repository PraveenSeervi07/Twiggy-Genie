import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  createSession,
  revokeSessionByToken,
  SAFE_USER_SELECT,
  type SafeUser,
} from "@/server/auth/session";
import { sanitizeReturnTo } from "@/lib/security/redirect";
import type { LoginInput, RegisterInput } from "@/server/validation/auth";

// Fixed synthetic hash used solely to keep login timing more uniform when an email is absent.
const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$0123456789abcdef0123456789abcdef$" + "0".repeat(128);

export interface AuthResult {
  user: SafeUser;
  sessionToken: string;
  expiresAt: Date;
  redirectTo: string;
}

async function recordAuditEvent(params: {
  userId?: string | null;
  action: string;
  outcome: "allow" | "deny" | "error";
  meta?: Record<string, string | number | boolean>;
}): Promise<void> {
  try {
    await prisma.auditEvent.create({
      data: {
        userId: params.userId ?? null,
        channel: "web",
        action: params.action,
        outcome: params.outcome,
        metaJson: params.meta ? JSON.stringify(params.meta) : null,
      },
    });
  } catch {
    // Audit logging failures should never mask the primary auth response.
  }
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);

  let user: SafeUser;
  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
      select: SAFE_USER_SELECT,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      await recordAuditEvent({
        action: "auth.register_duplicate",
        outcome: "deny",
      });
      throw new AppError(
        "EMAIL_ALREADY_REGISTERED",
        409,
        "An account with this email already exists.",
      );
    }
    throw error;
  }

  const session = await createSession(user.id);
  await recordAuditEvent({
    userId: user.id,
    action: "auth.register",
    outcome: "allow",
  });

  return {
    user,
    sessionToken: session.token,
    expiresAt: session.expiresAt,
    redirectTo: sanitizeReturnTo(input.returnTo, "/preferences"),
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const record = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      ...SAFE_USER_SELECT,
      passwordHash: true,
    },
  });

  const valid = record
    ? await verifyPassword(input.password, record.passwordHash)
    : await verifyPassword(input.password, DUMMY_PASSWORD_HASH).then(() => false);

  if (!record || !valid) {
    await recordAuditEvent({
      userId: record?.id ?? null,
      action: "auth.login_failed",
      outcome: "deny",
    });
    throw new AppError(
      "INVALID_CREDENTIALS",
      401,
      "Invalid email or password.",
    );
  }

  const user: SafeUser = {
    id: record.id,
    email: record.email,
    name: record.name,
    defaultCity: record.defaultCity,
    dietaryPreference: record.dietaryPreference,
    isDemoUser: record.isDemoUser,
  };

  const session = await createSession(user.id);
  await recordAuditEvent({
    userId: user.id,
    action: "auth.login",
    outcome: "allow",
  });

  return {
    user,
    sessionToken: session.token,
    expiresAt: session.expiresAt,
    redirectTo: sanitizeReturnTo(input.returnTo, "/discover"),
  };
}

export async function logoutSession(
  rawToken?: string,
  userId?: string | null,
): Promise<void> {
  const result = await revokeSessionByToken(rawToken);
  await recordAuditEvent({
    userId: userId ?? result.userId,
    action: "auth.logout",
    outcome: "allow",
  });
}

/**
 * Reusable ownership guard. Prefer scoping Prisma queries directly with
 * `where: { id, userId: principal.id }` to prevent TOCTOU races; use this
 * helper when checking an already-loaded entity.
 */
export function assertOwnership(
  resourceUserId: string | null | undefined,
  principalUserId: string,
): void {
  if (!resourceUserId || resourceUserId !== principalUserId) {
    throw new AppError("NOT_FOUND", 404, "Resource not found.");
  }
}
