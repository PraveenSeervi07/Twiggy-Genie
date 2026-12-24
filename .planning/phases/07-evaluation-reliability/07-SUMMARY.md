# Phase 7 Summary: Evaluation & Reliability

**Status:** Complete  
**Verified:** 2026-12-24

## Deliverables Implemented

1. **Deliverable A — Deterministic Evaluation Suite & API (`src/server/services/eval-service.ts`, `src/app/api/v1/evals/route.ts`)**
   - 7 deterministic evaluation cases (`DETERMINISTIC_EVAL_CASES`) covering recommendation relevance, Jain dietary compliance, peanut allergen exclusion, missing/unknown metadata handling, multi-step DAG planning, tool authorization boundaries (`confirm_high_value` forbidden), and grounded recommendation explanations.
   - Persists `EvalRun` and `EvalResult` rows in Prisma; `GET /api/v1/evals` and `POST /api/v1/evals` enforce `requireUser()`, `assertSameOrigin`, and rate limiting.
   - Historical reliability trends (`computeReliabilityTrend`) are computed only when `>= 2` runs exist.

2. **Deliverable B — Food Transparency Score (`src/server/services/food-transparency.ts`)**
   - Deterministic 0–100 information-completeness score (NOT a safety, health, or nutritional guarantee):
     - Ingredient List: 35 pts (`>=3` known, `1–2` partial, `0` missing)
     - Allergen Declaration: 35 pts (`verified` 35, `declared` 25, `unknown` 0)
     - Dietary & Allium Metadata: 20 pts (`dietaryType` 10 + `containsOnionGarlic !== null` 10)
     - Prep Time & Description: 10 pts (`prepMinutes` 5 + `description >= 12 chars` 5)
   - Integrated into `MenuDishItem` in `src/server/services/catalog-service.ts` and `DishCard` in `src/app/restaurants/[slug]/page.tsx`.

3. **Deliverable C — Explainability & Reliability Dashboard (`src/app/reliability/page.tsx`, `src/components/reliability/reliability-dashboard-client.tsx`)**
   - Added `/reliability` ("Reliability") to `NAV_LINKS` in `src/components/layout/site-header.tsx`.
   - Displays deterministic evaluation runner & results, deterministic rules vs AI explanations, and `ActivityTimelinePanel`.

4. **Deliverable D — Data Freshness Indicator (`src/server/services/data-freshness.ts`)**
   - Configurable threshold (`DATA_FRESHNESS_MAX_AGE_HOURS`, default `168` hours / 7 days).
   - Missing or invalid timestamps always produce `Unknown` (never `Fresh`); `aggregateMenuFreshness` surfaces `Stale` or `Unknown` rather than masking stale dishes.
   - Integrated into `RestaurantMenuResult` and `MenuDishItem` in `catalog-service.ts` and displayed on `/restaurants/[slug]`.

## Database Changes
- None. Reused existing `EvalRun`, `EvalResult`, `Restaurant.updatedAt`, and `Dish.updatedAt` fields.

## Verification Results
- `npx prisma validate`: **PASS**
- `npm test` (`vitest run`): **21/21 test files passed, 108/108 tests passed**
- `npm run lint` (`eslint .`): **PASS**
- `npm run typecheck` (`tsc --noEmit`): **PASS**
- `npm run build` (`next build`): **PASS**
