import { getServerEnv } from "@/server/env";
import { AppError } from "@/server/errors";

function normalizeOrigin(raw: string): string | null {
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/**
 * Enforces same-origin checks on state-changing browser requests.
 *
 * Policy:
 * - If an `Origin` header is present, it MUST match either the configured `APP_ORIGIN`
 *   or the request's `Host` origin (supporting http/https in local/proxy deployments).
 * - If `Origin` is absent, reject when `Sec-Fetch-Site` is `cross-site`.
 * - Non-browser CLI/integration callers without `Origin` or `Sec-Fetch-Site` are allowed
 *   so automated API tests work cleanly while cross-site browser CSRF is strictly blocked.
 */
export function assertSameOrigin(request: Request): void {
  const originHeader = request.headers.get("origin");
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();

  if (originHeader) {
    const requestOrigin = normalizeOrigin(originHeader);
    if (!requestOrigin) {
      throw new AppError("CSRF_REJECTED", 403, "Cross-origin request rejected.");
    }

    const allowedOrigins = new Set<string>();

    try {
      const env = getServerEnv();
      const envOrigin = normalizeOrigin(env.APP_ORIGIN);
      if (envOrigin) {
        allowedOrigins.add(envOrigin);
      }
    } catch {
      // Fallback solely to Host comparison if env validation fails elsewhere.
    }

    const rawHost =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host")?.trim();
    if (rawHost) {
      const forwardedProto = request.headers
        .get("x-forwarded-proto")
        ?.split(",")[0]
        ?.trim()
        .toLowerCase();
      const proto =
        forwardedProto === "https" || forwardedProto === "http"
          ? `${forwardedProto}:`
          : (() => {
              try {
                return new URL(request.url).protocol;
              } catch {
                return "http:";
              }
            })();
      const hostOrigin = normalizeOrigin(`${proto}//${rawHost}`);
      if (hostOrigin) {
        allowedOrigins.add(hostOrigin);
      }
    }

    if (!allowedOrigins.has(requestOrigin)) {
      throw new AppError("CSRF_REJECTED", 403, "Cross-origin request rejected.");
    }
    return;
  }

  if (secFetchSite === "cross-site") {
    throw new AppError("CSRF_REJECTED", 403, "Cross-origin request rejected.");
  }
}
