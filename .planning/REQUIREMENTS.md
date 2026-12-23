# Requirements: Twiggy Genie

**Defined:** 2026-12-23
**Core Value:** A user can safely discover, compare, assemble, preview, and confirm a meal order—via web UI, conversational concierge, or remote MCP client—with zero unconfirmed orders and zero silent violations of dietary or allergen constraints.

## v1 Requirements

Requirements for the India AI Open competition release. Mapped 1:1 to roadmap phases in the Traceability table below.

### Foundation & Authentication (`AUTH`)

- [x] **AUTH-01**: User can register a local account with email and passphrase (hashed via Argon2id or scrypt fallback if native binary unavailable on Node 26)
- [x] **AUTH-02**: User can sign in and maintain an authenticated `HttpOnly`, `SameSite=Lax`, `Secure` (in production) session across browser refreshes
- [x] **AUTH-03**: User can sign out from any page, revoking the server-side session record
- [ ] **AUTH-04**: User can create, view (prefix only), and revoke personal Bearer tokens for authenticated remote MCP clients; tokens are stored strictly as cryptographic hashes (SHA-256)
- [x] **AUTH-05**: Every user-scoped resource (preferences, carts, confirmations, orders, chat threads, MCP tokens) enforces server-side owner verification in database queries

### Discovery & Multi-City Catalog (`DISC`)

- [x] **DISC-01**: User can filter and search restaurants across all 6 mandatory cities: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune
- [x] **DISC-02**: User can search restaurants and dishes by keyword, cuisine, locality, rating, prep time, and open status with pagination
- [x] **DISC-03**: User can open a dedicated restaurant detail page showing metadata, service info, dietary badges, allergen transparency notes, and categorized menu sections
- [x] **DISC-04**: User can filter menu items by price/budget ceiling (INR), category, dietary tag, and excluded allergens
- [x] **DISC-05**: User can discover dishes across restaurants using budget-aware constraints (e.g., max ₹ per dish or per meal)

### Dietary, Allergen & Safety Enforcement (`SAFE`)

- [x] **SAFE-01**: Every dish stores an explicit canonical dietary classification (`veg`, `jain`, `eggetarian`, `non_veg`), with `jain` treated as a strict subset of `veg` (no onion, garlic, or root vegetables unless explicitly verified)
- [x] **SAFE-02**: Every dish stores structured allergen tags and an `allergenConfidence` status (`verified`, `declared`, `unknown`); `unknown` items are flagged and never silently guaranteed allergen-free
- [x] **SAFE-03**: User can save default dietary profile and allergen exclusions, persisted in SQLite and applied automatically across discovery, AI recommendations, and cart checks
- [x] **SAFE-04**: Server-side deterministic policy engine blocks or warns on cart additions and order previews that violate the user's saved/explicit dietary profile or allergen exclusions (regardless of LLM output)
- [x] **SAFE-05**: All user prompts, dish descriptions, and restaurant notes are treated as untrusted data with prompt-injection defenses (delimiter isolation, strict Zod tool input schemas, tool allowlisting, no secret leakage, no bypassed confirmation rules)

### Intelligence & Differentiation (`INTL`)

- [x] **INTL-01**: System generates intelligent, explainable dish recommendations (P0: Explainable Recommendations + Smart Meal Match scoring) citing concrete reasons (dietary match, allergen safety, budget fit, rating/prep time)
- [x] **INTL-02**: User can run the conversational AI concierge from a dedicated `/concierge` page and quick drawer to discover restaurants, get recommendations, compare dishes, and edit carts using server-side tool execution
- [x] **INTL-03**: AI concierge supports Gemini API (`@google/genai`) when `GEMINI_API_KEY` is configured and transparently falls back to a deterministic local orchestrator when no key is available
- [x] **INTL-04**: User can inspect Ingredient Intelligence notes (key ingredients, Jain-compliance flags, allergen source explanation) on dish detail views (P1)
- [x] **INTL-05**: User can compare 2–3 dishes side-by-side on price, dietary/allergen fit, prep time, and match score (P1)
- [x] **INTL-06**: User can run a Budget Optimizer query to assemble a complete meal (e.g., main + side/drink) within a target INR budget and dietary constraints (P1)

### Cart, Confirmation & Order Lifecycle (`ORDR`)

- [x] **ORDR-01**: User can add dishes with quantity, customization notes, and dietary/allergen verification to a persistent cart; adding from a second restaurant prompts explicit clear-and-switch confirmation
- [x] **ORDR-02**: User can view, edit quantities, remove items, and clear their cart via UI, conversational concierge, or MCP
- [x] **ORDR-03**: User can generate an order preview calculating itemized subtotal, taxes/fees (explicit formula), total INR, ETA estimate, dietary/allergen check summary, and a **cryptographically random, unexpired, single-use `confirmationId`** bound to user + cart hash + price snapshot
- [x] **ORDR-04**: Order placement **must** fail cleanly unless given a valid, unexpired, unused `confirmationId` matching the current user and exact cart snapshot
- [x] **ORDR-05**: Orders with server-computed total **strictly greater than ₹2,000** (`> 200000` paise) require an **additional explicit step-up confirmation** (`highValueConfirmed: true` + separate `highValueConfirmationToken` issued only after explicit user acknowledgment of the high-value warning)
- [x] **ORDR-06**: User can track an order through validated lifecycle states (`confirmed` → `preparing` → `out_for_delivery` → `delivered`, or `cancelled`) with timestamps and live-updating status timeline
- [x] **ORDR-07**: User can cancel an eligible order (before `out_for_delivery`) with an optional reason; terminal/dispatched orders reject cancellation with clear conflict error

### Remote MCP Server (`MCP`)

- [ ] **MCP-01**: Authenticated remote MCP server exposed at `/api/mcp` over **Streamable HTTP** (`@modelcontextprotocol/sdk`, stateless JSON response mode) rejecting unauthenticated requests with `401`
- [ ] **MCP-02**: Exposes `search_restaurants` tool with Zod input/output schemas, city/dietary/allergen/budget filters, and `readOnlyHint: true`
- [ ] **MCP-03**: Exposes `get_menu` tool returning categorized dishes with dietary classification, allergen flags/confidence, and pricing (`readOnlyHint: true`)
- [ ] **MCP-04**: Exposes `add_to_cart` tool enforcing owner scope, restaurant-conflict guard, and dietary/allergen policy checks
- [ ] **MCP-05**: Exposes `view_cart` tool returning persisted cart contents, calculated subtotal, and safety warnings (`readOnlyHint: true`)
- [ ] **MCP-06**: Exposes `preview_order` tool returning itemized totals, safety checks, `requiresHighValueConfirmation`, and short-lived `confirmationId` (plus high-value confirmation instructions when >₹2,000)
- [ ] **MCP-07**: Exposes `place_order` tool strictly validating `confirmationId` (existence, owner, expiry, single-use, cart hash match) and requiring step-up confirmation token for orders >₹2,000 (`destructiveHint: true` / state-changing)
- [ ] **MCP-08**: Exposes `track_order` tool returning owner-scoped order status and timeline (`readOnlyHint: true`)
- [ ] **MCP-09**: Exposes `cancel_order` tool enforcing owner scope and valid cancellation state transition (`destructiveHint: true`)

### Evaluation API & Quality Assurance (`EVAL`)

- [ ] **EVAL-01**: Evaluation API (`/api/eval/cases`, `/api/eval/runs`, `/api/eval/runs/[id]`) allows authorized execution and inspection of automated agent/MCP/policy evaluation runs
- [ ] **EVAL-02**: Repository includes **at least 25 structured, deterministic evaluation intents** spanning discovery across all 6 cities, dietary (`veg`/`jain`/`eggetarian`/`non_veg`), allergens, budgets, multi-step cart/preview/confirm flows, >₹2,000 step-up, cancellation, MCP contract checks, and prompt-injection/safety red-team prompts
- [ ] **EVAL-03**: Evaluation runner grades deterministic assertions (tool selection, hard constraint compliance, confirmation gate enforcement, no secret/policy leak, exact state changes) and records pass/fail evidence with latency and mode (`gemini` vs `local_fallback`)

### Design, Accessibility & Performance (`UIUX`)

- [ ] **UIUX-01**: Multi-page, scrollable, editorial food-concierge web application (Landing `/`, Discover `/discover`, Restaurant `/restaurants/[slug]`, Concierge `/concierge`, Cart & Checkout `/cart`, Orders `/orders` & `/orders/[id]`, Preferences `/preferences`, Developer/MCP & Eval Console `/developers`) avoiding generic Swiggy-clone and chatbot-dashboard tropes
- [ ] **UIUX-02**: Responsive desktop and mobile layouts, semantic HTML, WCAG AA contrast, keyboard navigation, focus rings, ARIA states, and `prefers-reduced-motion` respected across all animations
- [ ] **UIUX-03**: Purposeful motion and performance budget (Core Web Vitals minded: optimized `next/image`, no heavy unguarded WebGL on mobile, no layout shift, clean loading/empty/error states)

## v2 Requirements

Deferred beyond the India AI Open v1 competition scope.

- **PREF-02**: Long-term semantic preference memory learning implicitly from ratings and past orders with user-editable memory controls
- **DEC-02**: Multi-turn interactive Meal Decision Assistant wizard ("surprise me" / group voting mode)
- **CART-02**: Multi-restaurant split cart and scheduled future delivery slots
- **MCP-02**: OAuth 2.1 dynamic client registration / PKCE provider in addition to hashed personal Bearer tokens
- **OBS-02**: OpenTelemetry distributed tracing and external metrics dashboard export
- **EVAL-04**: LLM-as-a-judge qualitative rubric layered on top of deterministic assertions

## Out of Scope

| Feature | Reason |
|---------|--------|
| Swiggy/Zomato live scraping or cloning | Independent product vision; legal/ToS risk |
| Real payment gateway charges | Competition prototype; simulated checkout keeps scope clean and zero-cost |
| Real courier GPS / live socket tracking | Simulated lifecycle progression provides full demo fidelity |
| Paid UI templates / paid API dependencies | Zero-paid-dependency constraint |
| Native mobile apps | Responsive web meets all desktop/mobile goals |
| Unverified allergen-free guarantees | Safety integrity requires marking unknown items clearly instead of guessing |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1 | Complete |
| AUTH-02 | Phase 1 | Complete |
| AUTH-03 | Phase 1 | Complete |
| AUTH-05 | Phase 1 | Complete |
| DISC-01 | Phase 2 | Complete |
| DISC-02 | Phase 2 | Complete |
| DISC-03 | Phase 2 | Complete |
| DISC-04 | Phase 2 | Complete |
| DISC-05 | Phase 2 | Complete |
| SAFE-01 | Phase 2 | Complete |
| SAFE-02 | Phase 2 | Complete |
| SAFE-03 | Phase 2 | Complete |
| SAFE-04 | Phase 3 | Complete |
| ORDR-01 | Phase 3 | Complete |
| ORDR-02 | Phase 3 | Complete |
| ORDR-03 | Phase 3 | Complete |
| ORDR-04 | Phase 3 | Complete |
| ORDR-05 | Phase 3 | Complete |
| ORDR-06 | Phase 3 | Complete |
| ORDR-07 | Phase 3 | Complete |
| INTL-01 | Phase 4 | Complete |
| INTL-02 | Phase 4 | Complete |
| INTL-03 | Phase 4 | Complete |
| SAFE-05 | Phase 4 | Complete |
| INTL-04 | Phase 5 | Complete |
| INTL-05 | Phase 5 | Complete |
| INTL-06 | Phase 5 | Complete |
| AUTH-04 | Phase 6 | Pending |
| MCP-01 | Phase 6 | Pending |
| MCP-02 | Phase 6 | Pending |
| MCP-03 | Phase 6 | Pending |
| MCP-04 | Phase 6 | Pending |
| MCP-05 | Phase 6 | Pending |
| MCP-06 | Phase 6 | Pending |
| MCP-07 | Phase 6 | Pending |
| MCP-08 | Phase 6 | Pending |
| MCP-09 | Phase 6 | Pending |
| EVAL-01 | Phase 7 | Pending |
| EVAL-02 | Phase 7 | Pending |
| EVAL-03 | Phase 7 | Pending |
| UIUX-01 | Phase 8 | Pending |
| UIUX-02 | Phase 8 | Pending |
| UIUX-03 | Phase 8 | Pending |

**Coverage:**
- v1 requirements: 43 total
- Mapped to phases: 43
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-23*
*Last updated: 2026-12-23 after initialization*
