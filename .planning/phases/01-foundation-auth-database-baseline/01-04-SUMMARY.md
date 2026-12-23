# Phase 1 Plan 04 Summary: Authentication, Security Controls & Session Wiring

**Plan:** `01-04`
**Phase:** `01-foundation-auth-database-baseline`
**Completed:** 2026-12-23
**Status:** Complete & Verified
**Requirements Satisfied:** `AUTH-01`, `AUTH-02`, `AUTH-03`, `AUTH-05`

---

## Objective Achieved

Implemented the complete secure local authentication and session management layer, CSRF same-origin enforcement, in-process sliding-window rate limiting, strict Zod validation, bounded JSON request helper, `/api/v1/auth/*` REST route handlers, editorial `/auth/sign-in` and `/auth/sign-up` pages, live header/mobile-nav auth & sign-out wiring, protected `/preferences` baseline page, and unit + integration + production build verification.

## Files Created

- `src/server/auth/tokens.ts` — `generateOpaqueToken(bytes = 32)` and `sha256Hex()` using Node `crypto`
- `src/server/auth/session.ts` — `SESSION_COOKIE_NAME` (`tg_session`), `SESSION_TTL_DAYS` (`7`), `SafeUser`, `createSession()`, `setSessionCookie()`, `clearSessionCookie()`, `readSessionCookie()`, `getCurrentUser()`, `requireUser()`, `revokeSessionByToken()`
- `src/server/security/csrf.ts` — `assertSameOrigin()` enforcing `Origin` vs `APP_ORIGIN`/`Host` and rejecting `Sec-Fetch-Site: cross-site`
- `src/server/security/rate-limit.ts` — bounded in-process sliding-window `RateLimiter`, `checkRateLimit()`, `getClientIp()`, `resetRateLimiterForTests()`
- `src/server/validation/auth.ts` — strict Zod (`.strict()`) `registerSchema` and `loginSchema`
- `src/server/services/auth-service.ts` — `registerUser()`, `loginUser()`, `logoutSession()`, `assertOwnership()`, and safe `AuditEvent` recording
- `src/server/http/json.ts` — shared `readValidatedJson()` (16 KB bounded body), `okResponse()`, and `rateLimitedResponse()` with `Retry-After`
- `src/app/api/v1/auth/register/route.ts` — `POST /api/v1/auth/register` (`201`, defaults redirect to `/preferences`)
- `src/app/api/v1/auth/login/route.ts` — `POST /api/v1/auth/login` (`200`, defaults redirect to `/discover`, generic `401 INVALID_CREDENTIALS`)
- `src/app/api/v1/auth/logout/route.ts` — `POST /api/v1/auth/logout` (revokes DB session, clears cookie)
- `src/app/api/v1/auth/me/route.ts` — `GET /api/v1/auth/me` (`401` unauthenticated, returns `SafeUser`)
- `src/components/auth/auth-form.tsx` — accessible shared sign-in/sign-up form with no hardcoded credentials
- `src/components/auth/logout-button.tsx` — client sign-out button wired into header and mobile drawer
- `src/app/auth/sign-in/page.tsx` — editorial sign-in page with sanitized `returnTo`
- `src/app/auth/sign-up/page.tsx` — editorial sign-up page with sanitized `returnTo`
- `tests/unit/csrf-ratelimit.test.ts` — 8 unit tests for CSRF and sliding-window rate limiting
- `tests/integration/auth-flow.test.ts` — 6 integration tests against isolated temp SQLite DB

## Files Modified

- `src/app/layout.tsx` — marked `dynamic = "force-dynamic"`, loaded `getCurrentUser()` server-side, wired `user` and `<LogoutButton />` into `<SiteHeader />`
- `src/app/preferences/page.tsx` — protected server route redirecting unauthenticated users to `/auth/sign-in?returnTo=/preferences`, displaying safe user info, `isDemoUser` badge (if true), and Phase 2 notice

*(Note: `src/components/layout/site-header.tsx` and `src/components/layout/mobile-nav.tsx` already accepted `user` and `signOutSlot` from Plan `01-03`, so no edits were required.)*

## TDD & Verification Results

1. **TDD RED:** Ran `npm test -- tests/unit/csrf-ratelimit.test.ts tests/integration/auth-flow.test.ts` before implementation — both suites failed due to missing modules.
2. **TDD GREEN & Polish:** Implemented server core, routes, and UI; fixed a Vitest `vi.resetModules()` class-identity check in `tests/integration/auth-flow.test.ts` and removed an unused `_request` parameter in `src/app/api/v1/auth/me/route.ts`.
3. **Final Verification (`npm test && npm run lint && npm run typecheck && npm run build`):**
   - `npm test`: **5/5 test files passed, 54/54 tests passed** (`808ms`)
   - `npm run lint`: **PASS — 0 errors, 0 warnings**
   - `npm run typecheck`: **PASS — 0 errors**
   - `npm run build`: **PASS — Next.js 15.5.31 production build succeeded**

## Security Controls Verified

- Passwords stored as `scrypt$16384$8$1$<salt>$<hash>` (never plaintext; `passwordHash` excluded from `SafeUser` and API responses).
- Session tokens are 32-byte CSPRNG opaque tokens; DB stores strictly SHA-256 hex digest in `Session.tokenHash`.
- Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `NODE_ENV === "production"`, 7-day expiry.
- Logout atomically marks `Session.revokedAt` and clears cookie; subsequent `/api/v1/auth/me` returns `401`.
- Duplicate registration returns `409 EMAIL_ALREADY_REGISTERED`; wrong password and unknown email both return identical `401 INVALID_CREDENTIALS`.
- Strict Zod `.strict()` rejects unexpected mass-assignment fields (`role: "admin"` -> `400 VALIDATION_ERROR`).
- `returnTo` validated via `sanitizeReturnTo()` (external URL rejected -> default `/discover` or `/preferences`).
- `AuditEvent` records created for register, login, login_failed, and logout with zero secret/password/token leakage.

## Deviations & Notes

- Added `src/server/http/json.ts` as a small shared helper to avoid duplicating the 16 KB bounded JSON parse and `429 Retry-After` envelope across `register` and `login`.
- Next.js printed a non-fatal warning about an extra lockfile in `/Users/praveensirvi/package-lock.json`; did not modify anything outside this repository.
- In-process rate limiter is documented explicitly as single-node/local-first for v1.
