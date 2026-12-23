const CONTROL_CHAR_REGEX = /[\x00-\x1F\x7F]/;
const MAX_RETURN_TO_LENGTH = 2048;

export function sanitizeReturnTo(
  raw: string | null | undefined,
  fallback: string,
): string {
  if (typeof raw !== "string") {
    return fallback;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_RETURN_TO_LENGTH) {
    return fallback;
  }

  // Must start with a single "/" and never "//".
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }

  // Reject backslashes and ASCII control characters.
  if (trimmed.includes("\\") || CONTROL_CHAR_REGEX.test(trimmed)) {
    return fallback;
  }

  // Reject any colon before "?" or "#" (prevents scheme injection like "/http:...").
  const pathPart = trimmed.split(/[?#]/, 1)[0] ?? "";
  if (pathPart.includes(":")) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "http://internal.invalid");
  } catch {
    return fallback;
  }

  if (parsed.origin !== "http://internal.invalid") {
    return fallback;
  }

  if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
    return fallback;
  }

  // Prevent auth redirect loops and redirects into API endpoints.
  if (
    parsed.pathname === "/auth" ||
    parsed.pathname.startsWith("/auth/") ||
    parsed.pathname === "/api" ||
    parsed.pathname.startsWith("/api/")
  ) {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
