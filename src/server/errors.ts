import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "EMAIL_ALREADY_REGISTERED"
  | "INVALID_CREDENTIALS"
  | "CSRF_REJECTED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
  meta: {
    requestId: string;
  };
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(
    code: ErrorCode,
    status: number,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function createRequestId(): string {
  return randomUUID();
}

export function redactSensitiveString(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/tg_mcp_[A-Za-z0-9._~+/=-]+/g, "tg_mcp_[REDACTED]")
    .replace(/tg_session=[^;\s]+/g, "tg_session=[REDACTED]")
    .replace(/AIza[A-Za-z0-9_-]{10,}/g, "AIza[REDACTED]")
    .replace(/cnf_[A-Za-z0-9._~+/=-]+/g, "cnf_[REDACTED]")
    .replace(/hv_[A-Za-z0-9._~+/=-]+/g, "hv_[REDACTED]");
}

export function toErrorResponse(
  error: unknown,
  requestId: string = createRequestId(),
): NextResponse<ErrorEnvelope> {
  if (error instanceof AppError) {
    const body: ErrorEnvelope = {
      error: {
        code: error.code,
        message: redactSensitiveString(error.message),
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
      meta: { requestId },
    };
    return NextResponse.json(body, { status: error.status });
  }

  // Log only safe error metadata — never raw DB errors, messages, or stacks.
  const errorName = error instanceof Error ? error.name : typeof error;
  console.error("[api_error]", { requestId, errorName });

  return NextResponse.json<ErrorEnvelope>(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
      meta: { requestId },
    },
    { status: 500 },
  );
}
