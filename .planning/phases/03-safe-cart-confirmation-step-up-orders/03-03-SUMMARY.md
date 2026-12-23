# Phase 3 Plan 03 Summary: Order Service, Confirmation Gate, >₹2,000 Step-Up & Tests

**Plan:** `03-03`
**Phase:** `03-safe-cart-confirmation-step-up-orders`
**Completed:** 2026-12-23
**Status:** Complete & Verified
**Requirements Satisfied:** `SAFE-04`, `ORDR-03`, `ORDR-04`, `ORDR-05`, `ORDR-06`, `ORDR-07`

---

## Files Created
- `src/server/services/order-snapshot.ts` — server-only `computeCartSnapshotHash()` and `generateOrderNumber()`.
- `src/server/services/order-service.ts` — `previewOrder()` (10m TTL hashed `cnf_` token, supersedes prior previews), `confirmHighValueOrder()` (exact `acknowledgedTotalPaise` + `confirmed: true`, hashed `hv_` token, rejects double-issuance), `placeOrder()` (ACID `prisma.$transaction`, timing-safe hash checks, live policy drift re-validation, atomic `updateMany` claim, `P2002` replay mapping), `listOrders()`, `getOrderById()`, `cancelOrder()` (`confirmed`/`preparing` only), and `advanceOrderStatusDemo()`.
- `src/app/api/v1/orders/preview/route.ts` — `POST /api/v1/orders/preview`.
- `src/app/api/v1/orders/confirm-high-value/route.ts` — `POST /api/v1/orders/confirm-high-value`.
- `src/app/api/v1/orders/route.ts` — `GET /api/v1/orders` and `POST /api/v1/orders`.
- `src/app/api/v1/orders/[id]/route.ts` — `GET /api/v1/orders/[id]`.
- `src/app/api/v1/orders/[id]/cancel/route.ts` — `POST /api/v1/orders/[id]/cancel`.
- `src/app/api/v1/orders/[id]/advance-demo/route.ts` — `POST /api/v1/orders/[id]/advance-demo` (gated by `ENABLE_DEMO_CONTROLS=true`).
- `tests/integration/cart-order-lifecycle.test.ts` — 5 integration tests covering cart guards, `A -> B -> A` invalidation, expiry, replay, policy drift, `200000` vs `>200000` paise step-up, `Promise.all` concurrent race safety, IDOR, cancellation window, demo progression, and audit redaction.

## Verification Evidence
- `npm test` → `tests/integration/cart-order-lifecycle.test.ts` **5/5 passed**.
- `npm run lint`, `npm run typecheck`, and `npm run build` pass.
