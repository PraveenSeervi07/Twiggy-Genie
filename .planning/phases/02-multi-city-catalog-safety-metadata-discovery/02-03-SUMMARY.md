# Phase 2 Plan 03 Summary: Catalog & Preferences Services and REST APIs

**Plan:** `02-03`
**Phase:** `02-multi-city-catalog-safety-metadata-discovery`
**Completed:** 2026-12-23
**Status:** Complete & Verified
**Requirements Satisfied:** `DISC-01`, `DISC-02`, `DISC-03`, `DISC-04`, `DISC-05`, `SAFE-01`, `SAFE-02`, `SAFE-03` (service/API layer)

---

## Files Created
- `src/server/services/preferences-service.ts` — owner-scoped `getUserPreferences()` and transactional `updateUserPreferences()`.
- `src/server/services/catalog-service.ts` — shared `searchRestaurants()` and `getRestaurantMenuBySlug()` powered by `safety-policy.ts`, returning safe dishes, separate `needsVerificationDishes`, and pagination metadata.
- `src/app/api/v1/preferences/route.ts` — `GET/PATCH /api/v1/preferences` (`401` unauthenticated, CSRF `assertSameOrigin` on `PATCH`, strict Zod).
- `src/app/api/v1/restaurants/route.ts` — `GET /api/v1/restaurants` with multi-city, keyword, cuisine, locality, rating, prep time, open-only, dietary, allergen, and max INR/dish filtering + automatic saved profile enforcement.
- `src/app/api/v1/restaurants/[slug]/route.ts` — `GET /api/v1/restaurants/[slug]` returning restaurant details, safe menu, `needsVerificationDishes`, and `404` on unknown slug.
- `tests/integration/catalog-preferences-api.test.ts` — 3 integration tests verifying `401` auth guard, saved profile persistence & non-weakening enforcement, city/budget/open filters, `unknown` allergen separation, and `404`.

## Verification Evidence
- `npm test` → `tests/integration/catalog-preferences-api.test.ts` **3/3 passed** (`921ms`).
- `npm run typecheck` → **0 errors**.
- `npm run lint` → **0 errors, 0 warnings**.
