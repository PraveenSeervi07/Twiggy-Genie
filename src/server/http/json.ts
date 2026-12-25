import { NextResponse } from "next/server";
import type { z } from "zod";
import { AppError } from "@/server/errors";

const DEFAULT_MAX_BODY_BYTES = 16 * 1024; // 16 KB

export async function readValidatedJson<T>(
  request: Request,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES,
): Promise<T> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new AppError("VALIDATION_ERROR", 400, "Request payload is too large.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new AppError("VALIDATION_ERROR", 400, "Unable to read request body.");
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new AppError("VALIDATION_ERROR", 400, "Request payload is too large.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new AppError("VALIDATION_ERROR", 400, "Invalid JSON request body.");
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    const fieldErrors = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    throw new AppError(
      "VALIDATION_ERROR",
      400,
      "Invalid request input.",
      { fields: fieldErrors },
    );
  }

  return result.data;
}

export function okResponse<T>(
  data: T,
  requestId: string,
  status = 200,
): NextResponse {
  const response = NextResponse.json(
    {
      data,
      meta: { requestId },
    },
    { status },
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function rateLimitedResponse(
  requestId: string,
  retryAfterSeconds: number,
): NextResponse {
  const safeRetryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  const response = NextResponse.json(
    {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please try again later.",
      },
      meta: { requestId },
    },
    { status: 429 },
  );
  response.headers.set("Retry-After", String(safeRetryAfter));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
