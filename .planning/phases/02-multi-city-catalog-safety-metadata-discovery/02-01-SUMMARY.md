# Phase 2 Plan 01 Summary: Domain Constants, Safety Policy & Validation

**Plan:** `02-01`
**Phase:** `02-multi-city-catalog-safety-metadata-discovery`
**Completed:** 2026-12-23
**Status:** Complete & Verified
**Requirements Satisfied:** `SAFE-01`, `SAFE-02`, `DISC-01`, `DISC-04` (domain/validation layer)

---

## Files Created
- `src/lib/domain/catalog.ts` — canonical enums & labels for `CITIES` (6 mandatory cities), `DIETARY_TYPES` (`jain`, `veg`, `eggetarian`, `non_veg`), `ALLERGENS` (10 canonical allergens), `ALLERGEN_CONFIDENCE` (`verified`, `declared`, `unknown`), `DISH_CATEGORIES`, `inrToPaise()`, `paiseToInr()`, `formatInr()`.
- `src/server/services/safety-policy.ts` — deterministic `getAllowedDietaryTypes()`, `getStrictestDietary()`, `resolveEffectivePolicy()`, and `evaluateDishSafety()` (strict `jain` ⊂ `veg` ⊂ `eggetarian` ⊂ `non_veg`, Jain `containsOnionGarlic === false` requirement, allergen exclusion blocking, and `needs_verification` flagging for `allergenConfidence: "unknown"`).
- `src/server/validation/catalog.ts` — strict Zod query schemas (`restaurantQuerySchema`, `menuQuerySchema`).
- `src/server/validation/preferences.ts` — strict Zod (`.strict()`) `updatePreferencesSchema`.
- `tests/unit/safety-policy.test.ts` — 5 unit tests covering hierarchy, Jain onion/garlic rule, strictest intersection, allergen blocking, `unknown` confidence, and INR/paise math.

## Verification Evidence
- `npm test` → `tests/unit/safety-policy.test.ts` **5/5 passed** (`26ms`).
- `npm run typecheck` → **0 errors**.
- `npm run lint` → **0 errors, 0 warnings**.
