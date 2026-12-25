import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { getAiMode } from "@/server/env";
import { extractSafeErrorInfo } from "@/server/errors";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const aiMode = getAiMode();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        db: "up",
        aiMode,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[health_check_failed]", extractSafeErrorInfo(error));
    return NextResponse.json(
      {
        status: "degraded",
        db: "down",
        aiMode,
      },
      { status: 503 },
    );
  }
}
