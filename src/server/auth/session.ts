import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { generateOpaqueToken, sha256Hex } from "./tokens";

export const SESSION_COOKIE_NAME = "tg_session";
export const SESSION_TTL_DAYS = 7;

const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  defaultCity: string | null;
  dietaryPreference: string;
  isDemoUser: boolean;
}

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  defaultCity: true,
  dietaryPreference: true,
  isDemoUser: true,
} as const;

export interface CreatedSession {
  token: string;
  expiresAt: Date;
}

export async function createSession(userId: string): Promise<CreatedSession> {
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date,
): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function readSessionCookie(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}

export async function getCurrentUser(
  rawToken?: string,
): Promise<SafeUser | null> {
  const token = rawToken ?? (await readSessionCookie());
  if (!token || token.trim().length === 0) {
    return null;
  }

  const tokenHash = sha256Hex(token);
  const now = new Date();

  const session = await prisma.session.findFirst({
    where: {
      tokenHash,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    select: {
      user: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  return session?.user ?? null;
}

export async function requireUser(rawToken?: string): Promise<SafeUser> {
  const user = await getCurrentUser(rawToken);
  if (!user) {
    throw new AppError("UNAUTHORIZED", 401, "Authentication required.");
  }
  return user;
}

export async function revokeSessionByToken(
  rawToken?: string,
): Promise<{ revokedCount: number; userId: string | null }> {
  const token = rawToken ?? (await readSessionCookie());
  if (!token || token.trim().length === 0) {
    return { revokedCount: 0, userId: null };
  }

  const tokenHash = sha256Hex(token);
  const existing = await prisma.session.findUnique({
    where: { tokenHash },
    select: { userId: true },
  });

  const result = await prisma.session.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return {
    revokedCount: result.count,
    userId: existing?.userId ?? null,
  };
}
