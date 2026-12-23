# Phase 3 Plan 01 Summary: Schema Invalidation, Audit, Pricing & Orders Domain

**Plan:** `03-01`
**Phase:** `03-safe-cart-confirmation-step-up-orders`
**Completed:** 2026-12-23
**Status:** Complete & Verified
**Requirements Satisfied:** `ORDR-03`, `ORDR-05`, `ORDR-06`, `ORDR-07` (foundation & domain layer)

---

## Files Created / Modified
- `prisma/schema.prisma` & `prisma/migrations/*_add_confirmation_invalidation/` — added `invalidatedAt DateTime?`, `invalidationReason String?`, and `@@index([userId, usedAt, invalidatedAt])` on `OrderConfirmation`.
- `src/server/errors.ts` — expanded `ErrorCode` union with all Phase 3 deterministic cart, safety, confirmation, high-value step-up, and order lifecycle codes.
- `src/server/services/audit-service.ts` — extracted shared `recordAuditEvent()` accepting `channel: "web" | "concierge" | "mcp" | "eval"` with automatic `redactSensitiveString()` sanitization.
- `src/server/services/auth-service.ts` — updated to reuse `recordAuditEvent()` from `audit-service.ts`.
- `src/lib/domain/pricing.ts` — pure integer-paise `calculateOrderPricing()` (`HIGH_VALUE_THRESHOLD_PAISE = 200_000`, `GST_RATE_BPS = 500`).
- `src/lib/domain/orders.ts` — `ORDER_STATUSES`, `CANCELLABLE_STATUSES`, `ALLOWED_ORDER_TRANSITIONS`, `canTransitionOrderStatus()`, `canCancelOrder()`, `getNextDemoStatus()`, `computeCartSnapshotHash()`, `generateOrderNumber()`.
- `src/server/validation/cart-orders.ts` — strict `.strict()` Zod schemas for cart, preview, high-value confirmation, order placement, and cancellation.
- `tests/unit/pricing-orders.test.ts` — 6 unit tests covering `200000` vs `200001` paise boundary, 5% GST rounding, canonical hash ordering/tampering, status transitions, and `confirmHighValueSchema`.

## Verification Evidence
- `npx prisma validate` & `npx prisma migrate status` → up to date.
- `npm test` → **9/9 test files, 69/69 tests passed**.
- `npm run typecheck` → **0 errors**.
