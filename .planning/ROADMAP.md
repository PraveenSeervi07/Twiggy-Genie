# Roadmap: Twiggy Genie

**Structure Mode:** Vertical MVP (`mvp`) — each phase delivers a working, verifiable end-to-end slice.
**Total Phases:** 8
**v1 Requirements Mapped:** 43 / 43 (100% coverage)

---

### Phase 1: Foundation, Auth & Database Baseline
**Goal:** Bootstrap the zero-cost Next.js + TypeScript + Tailwind + SQLite + Prisma workspace (verifying Node 26 / LTS compatibility), establish the editorial design tokens/shell, and ship secure local authentication with owner-scoped authorization.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `AUTH-01`, `AUTH-02`, `AUTH-03`, `AUTH-05`
**Success Criteria:**
1. App boots locally with zero paid dependencies; Prisma migrations apply cleanly to SQLite; `/api/health` reports DB readiness and AI mode without leaking secrets.
2. User can register, sign in, stay signed in across refreshes (`HttpOnly` hashed session cookie), and sign out from any page.
3. Unauthenticated requests to protected routes return `401`, and cross-user lookups fail safely (`404`/denied).
4. Editorial typography, color tokens, global nav chrome, and `.env.example` are in place.

---

### Phase 2: Multi-City Catalog, Safety Metadata & Discovery
**Goal:** Model and curate a verified, provenance-labeled seed dataset spanning all 6 mandatory cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) with canonical dietary/allergen metadata, and ship `/discover`, `/restaurants/[slug]`, and `/preferences`.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `DISC-01`, `DISC-02`, `DISC-03`, `DISC-04`, `DISC-05`, `SAFE-01`, `SAFE-02`, `SAFE-03`
**Success Criteria:**
1. User can search and filter restaurants and dishes across all 6 mandatory cities by keyword, cuisine, locality, rating, prep time, INR budget, dietary type (`veg`/`jain`/`eggetarian`/`non_veg`), and excluded allergens.
2. Restaurant detail pages display categorized menus, dietary/allergen badges, and clear warnings for `allergenConfidence: unknown` items.
3. Saved user dietary/allergen preferences persist in SQLite and automatically govern discovery queries.
4. Automated unit/integration tests verify dietary hierarchy (`jain` ⊂ `veg` ⊂ `eggetarian` ⊂ `non_veg`) and allergen filtering.

---

### Phase 3: Safe Cart, Confirmation Gate, >₹2,000 Step-Up & Order Lifecycle
**Goal:** Build the deterministic server-side policy engine, persistent cart, atomic order preview/confirmation flow (including >₹2,000 step-up verification), and order tracking/cancellation UI (`/cart`, `/orders`, `/orders/[id]`).
**Mode:** mvp
**UI hint:** yes
**Requirements:** `SAFE-04`, `ORDR-01`, `ORDR-02`, `ORDR-03`, `ORDR-04`, `ORDR-05`, `ORDR-06`, `ORDR-07`
**Success Criteria:**
1. Cart additions enforce dietary/allergen policy server-side and guard against accidental cross-restaurant overwrites.
2. `preview_order` calculates exact integer-paise totals (explicit GST/packaging/delivery formula) and stores a hashed, expiring, single-use `confirmationId` bound to the cart snapshot.
3. `place_order` rejects missing, forged, expired, reused, or cart-drifted confirmations; orders **strictly > ₹2,000** (`> 200000` paise) fail without explicit step-up acknowledgment token.
4. User can view simulated order journey timeline and cancel only `confirmed`/`preparing` orders (dispatched/delivered reject cleanly).
5. Integration tests verify concurrent double-submit protection and `200000` vs `200001` paise boundary.

---

### Phase 4: AI Concierge, Explainable Recommendations & Prompt Safety
**Goal:** Deliver the dual-mode AI orchestrator (Gemini API via `@google/genai` + clearly labeled deterministic local fallback), Smart Meal Match scoring, Explainable Recommendations, prompt-injection containment, and the `/concierge` page + slide-over drawer.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `INTL-01`, `INTL-02`, `INTL-03`, `SAFE-05`
**Success Criteria:**
1. Concierge operates seamlessly both with `GEMINI_API_KEY` and completely offline (`local_fallback`), visibly indicating active mode.
2. Recommendations include Smart Meal Match scores and grounded plain-language reasons citing dietary, allergen, budget, and prep-time attributes.
3. Users can discover, inspect menus, add to cart, preview, and initiate explicit confirmation directly from structured cards inside `/concierge`.
4. Direct and indirect prompt-injection tests cannot disable dietary/allergen rules, bypass confirmation IDs or >₹2,000 step-up, or leak secrets.

---

### Phase 5: High-Value Differentiators (P1)
**Goal:** Layer on focused differentiators that sharpen competition utility without feature bloat: Ingredient Intelligence, Dish Comparison (2–3 items), Budget Optimizer, and conversational cart editing polish.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `INTL-04`, `INTL-05`, `INTL-06`
**Success Criteria:**
1. Dish views expose structured Ingredient Intelligence notes (key ingredients, Jain compliance breakdown, allergen sources) without unverifiable nutritional claims.
2. User can select 2–3 dishes from `/discover` or `/restaurants/[slug]` and compare price, dietary/allergen safety, prep time, and match score side by side.
3. Budget Optimizer deterministically assembles safe meal combos within a target INR cap across UI and concierge.

---

### Phase 6: Authenticated Remote MCP Server (Streamable HTTP)
**Goal:** Expose the shared domain services as a spec-compliant, stateless Streamable HTTP MCP server at `/api/mcp` secured by hashed personal Bearer tokens managed in `/developers`, implementing the exact 8 required tools.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `AUTH-04`, `MCP-01`, `MCP-02`, `MCP-03`, `MCP-04`, `MCP-05`, `MCP-06`, `MCP-07`, `MCP-08`, `MCP-09`
**Success Criteria:**
1. Users can create (plaintext shown once), inspect prefixes, and revoke hashed MCP Bearer tokens in `/developers`.
2. Unauthenticated or revoked-token calls to `POST /api/mcp` immediately return `401 Unauthorized`.
3. `tools/list` exposes exactly: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order` with strict Zod input/output schemas and annotations.
4. End-to-end tool lifecycle verified via automated Streamable HTTP client test and MCP Inspector, including confirmation ID & >₹2,000 step-up rejections.

---

### Phase 7: Evaluation API & ≥25 Evaluation Intents
**Goal:** Implement the deterministic Evaluation API (`/api/eval/cases`, `/api/eval/runs`, `/api/eval/runs/[id]`), seed ≥25 (target 30) evaluation intents covering all cities, diets, allergens, budgets, confirmation gates, >₹2,000 step-up, cancellation, MCP auth, and prompt-injection cases, and render run evidence inside `/developers`.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `EVAL-01`, `EVAL-02`, `EVAL-03`
**Success Criteria:**
1. At least 25 (planned 30) active evaluation cases exist in SQLite/seed covering all 9 categories and all 6 cities.
2. Evaluation runner executes deterministically against isolated test state, grades assertions without secret leakage, and persists pass/fail metrics + latency + AI mode.
3. `/developers` Evaluation tab allows authorized execution and clear inspection of historical runs and individual failures.

---

### Phase 8: Editorial Landing Polish, Motion, Accessibility & Verification
**Goal:** Complete the distinctive scrollable `/` editorial landing page, apply restrained, audited purposeful motion (honoring `prefers-reduced-motion`), verify responsive layouts, WCAG AA contrast, Core Web Vitals, security headers, and execute full Playwright + manual UAT sign-off.
**Mode:** mvp
**UI hint:** yes
**Requirements:** `UIUX-01`, `UIUX-02`, `UIUX-03`
**Success Criteria:**
1. `/` delivers an unmistakable editorial culinary-concierge identity (no Swiggy clone or generic chatbot look) with crisp local imagery and smooth purposeful scroll/interaction motion.
2. Responsive checks pass at `375px`, `768px`, `1280px`, and `1440px` with zero horizontal overflow, clean empty/loading/error states, and zero console errors.
3. Accessibility audit passes keyboard navigation, focus traps, semantic landmarks, color+text dietary badges, and `prefers-reduced-motion`.
4. Full verification bundle (`npm run build`, unit/integration tests, MCP test, ≥25 eval suite, Playwright E2E) succeeds with recorded evidence.

---

*Last updated: 2026-12-23 after initialization*
