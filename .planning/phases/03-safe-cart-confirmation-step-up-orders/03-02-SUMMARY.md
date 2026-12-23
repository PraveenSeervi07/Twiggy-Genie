# Phase 3 Plan 02 Summary: Cart Service & REST APIs

**Plan:** `03-02`
**Phase:** `03-safe-cart-confirmation-step-up-orders`
**Completed:** 2026-12-23
**Status:** Complete & Verified
**Requirements Satisfied:** `SAFE-04`, `ORDR-01`, `ORDR-02`

---

## Files Created
- `src/server/services/cart-service.ts` — `getCart()`, `addToCart()` (increment up to 20, single-restaurant `409 RESTAURANT_CONFLICT`, closed/unavailable checks, dietary/allergen/unknown-acknowledgement policy checks), `updateCartItem()` (quantity replace 1..20), `removeCartItem()`, `clearCart()`, and atomic `invalidateActiveConfirmations()` inside `prisma.$transaction`.
- `src/app/api/v1/cart/route.ts` — `GET /api/v1/cart` and `DELETE /api/v1/cart`.
- `src/app/api/v1/cart/items/route.ts` — `POST /api/v1/cart/items`.
- `src/app/api/v1/cart/items/[id]/route.ts` — `PATCH /api/v1/cart/items/[id]` and `DELETE /api/v1/cart/items/[id]`.

## Verification Evidence
- Covered by `tests/integration/cart-order-lifecycle.test.ts` (cart CRUD, restaurant conflict/replace, closed restaurant, dietary/allergen/unknown blocking, `A -> B -> A` invalidation).
- `npm run lint`, `npm run typecheck`, and `npm run build` pass.
