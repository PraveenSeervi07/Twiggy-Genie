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
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR"
  | "EMPTY_CART"
  | "RESTAURANT_CLOSED"
  | "DISH_UNAVAILABLE"
  | "RESTAURANT_CONFLICT"
  | "CART_LIMIT_EXCEEDED"
  | "DIETARY_POLICY_VIOLATION"
  | "ALLERGEN_POLICY_VIOLATION"
  | "UNKNOWN_ALLERGENS_UNACKNOWLEDGED"
  | "CONFIRMATION_REQUIRED"
  | "CONFIRMATION_INVALID"
  | "CONFIRMATION_EXPIRED"
  | "CONFIRMATION_ALREADY_USED"
  | "CONFIRMATION_INVALIDATED"
  | "CART_MODIFIED_AFTER_PREVIEW"
  | "HIGH_VALUE_CONFIRMATION_REQUIRED"
  | "HIGH_VALUE_TOKEN_INVALID"
  | "HIGH_VALUE_AMOUNT_MISMATCH"
  | "HIGH_VALUE_ALREADY_CONFIRMED"
  | "ORDER_NOT_CANCELLABLE"
  | "INVALID_STATUS_TRANSITION"
  | "TOOL_NOT_ALLOWED"
  | "TOOL_EXECUTION_FAILED"
  | "INVALID_PLAN"
  | "STREAM_INTERRUPTED"
  | "IDEMPOTENCY_CONFLICT";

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
    return NextResponse.json(body, {
      status: error.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // Detect Prisma / SQLite database connectivity or missing-schema failures without leaking internals.
  const errName = error instanceof Error ? error.name : typeof error;
  const errMsg = error instanceof Error ? error.message : "";
  const isDbUnavailable =
    errName === "PrismaClientInitializationError" ||
    errName === "PrismaClientRustPanicError" ||
    /P2021|P2022|P1001|P1003|readonly database|unable to open database|no such table/i.test(
      errMsg,
    );

  console.error("[api_error]", { requestId, errorName: errName });

  if (isDbUnavailable) {
    return NextResponse.json<ErrorEnvelope>(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message:
            "Database storage is temporarily unavailable in this environment.",
        },
        meta: { requestId },
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json<ErrorEnvelope>(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
      meta: { requestId },
    },
    {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
