# Phase 2 Context: Multi-City Catalog, Safety Metadata & Discovery

**Gathered:** 2026-12-23
**Status:** Ready for planning
**Requirements:** `DISC-01`, `DISC-02`, `DISC-03`, `DISC-04`, `DISC-05`, `SAFE-01`, `SAFE-02`, `SAFE-03`

<domain>
## Phase Boundary

Curate and seed the multi-city restaurant and dish catalog across all 6 mandatory cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) with canonical dietary and allergen metadata, implement the deterministic dietary/allergen safety filtering engine, build `GET /api/v1/restaurants`, `GET /api/v1/restaurants/[slug]`, and `GET/PATCH /api/v1/preferences`, and ship `/discover`, `/restaurants/[slug]`, and editable `/preferences` UI. Does NOT include cart mutations, order preview/confirmation, >₹2,000 checkout, AI concierge, or MCP server (Phases 3–6).
</domain>

<decisions>
## Implementation Decisions

### 1. Seed Dataset Source & Scale
- **Decision:** Author a **curated, competition-original seed dataset** (`dataProvenance: "curated_competition_seed"`) with **~18–24 restaurants** (3–4 per city across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune) and **~6–8 dishes per restaurant**.
- **Coverage requirements:** Must include:
  - All 6 mandatory cities with realistic localities and cuisines.
  - All 4 canonical dietary classifications (`jain`, `veg`, `eggetarian`, `non_veg`), with explicit `containsOnionGarlic` boolean/null tracking for `jain`.
  - Multiple `DishAllergen` records (`dairy`, `gluten`, `peanuts`, `tree_nuts`, `soy`, `eggs`, `shellfish`, `fish`, `sesame`, `mustard`) and explicit `allergenConfidence` distribution (`verified`, `declared`, `unknown`).
  - Dish prices in integer paise spanning budget-friendly (<₹250) up to higher-ticket/feast items enabling >₹2,000 cart/order testing in Phase 3+.
  - Both open and closed (`isOpen: false`) sample restaurants to verify open-status filtering.

### 2. `allergenConfidence: "unknown"` Handling
- **Decision:** When a user has active allergen exclusions:
  - **Discovery (`/discover` & `search`):** Exclude `unknown` allergen-confidence dishes from **Safe Matches** by default (never claim they are allergen-free).
  - **Restaurant Menu (`/restaurants/[slug]` & `get_menu`):** Group or clearly badge `unknown` dishes in a **"Needs Verification"** section with an unmistakable warning seal (`CHECK ALLERGENS · UNKNOWN`), separate from verified/declared safe dishes.

### 3. Catalog Imagery Strategy (Phase 2)
- **Decision:** Use **clean editorial monogram/cuisine-pattern placeholders** in Phase 2 (zero broken images, zero external hotlinks, zero paid stock). Curated local food photography in `public/images/` is deferred to Phase 8.

### 4. Budget-Aware Discovery Filter Semantics
- **Decision:** Filter by **max INR per dish** (`maxPriceInr`, converted server-side to `maxPricePaise`) using a clean numeric/slider control plus quick editorial preset chips (`≤ ₹250`, `≤ ₹450`, `≤ ₹800`).

### Inherited Decisions (Locked in PRD / ARCHITECTURE / SECURITY / DESIGN_SYSTEM)
- **Dietary hierarchy:** `jain` query → `jain` only (`containsOnionGarlic === false`); `veg` → `veg` + `jain`; `eggetarian` → `veg` + `jain` + `eggetarian`; `non_veg` → all four.
- **Profile + explicit constraint intersection:** Effective dietary/allergen filter combines saved user profile with any stricter explicit query parameters; authenticated `PATCH /api/v1/preferences` updates saved defaults (`defaultCity`, `dietaryPreference`, `allergenExclusions[]`, `defaultBudgetPaise`).
- **Accessibility seal rule:** Every dietary and allergen indicator uses **icon/shape + text + color** (never color alone).
- **Money:** Strictly integer paise in DB and calculations; formatted to INR cleanly in UI/API.
</decisions>

<specifics>
## Specific Ideas & Notes
- Keep the shared discovery & safety filtering logic inside `src/server/services/` (`catalog-service.ts`, `safety-policy.ts`, `preferences-service.ts`) so Phase 3 (Cart), Phase 4 (Concierge), and Phase 6 (MCP `search_restaurants` & `get_menu`) call the exact same functions without duplication.
- Keep `prisma/seed.ts` idempotent so running `npm run db:seed` updates/ensures both the optional env-gated demo user (from Phase 1) and the curated multi-city catalog without duplicating rows.
</specifics>

<deferred>
## Deferred Ideas
- Cart add/edit/remove & restaurant-conflict modal → Phase 3 (show clean "Cart & ordering arrive in Phase 3" notice on dish cards if needed, or non-mutating UI state)
- Smart Meal Match AI scoring & conversational concierge → Phase 4
- Ingredient Intelligence expandable drawer, Dish Comparison matrix & Budget Optimizer → Phase 5
- Local food photography in `public/images/` → Phase 8
</deferred>
