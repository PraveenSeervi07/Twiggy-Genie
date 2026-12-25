# Twiggy Genie

An independent, safety-first AI food discovery and ordering concierge across six Indian cities, pairing an editorial web application with a grounded conversational AI Concierge and an authenticated Streamable HTTP Model Context Protocol (MCP) server.

For system internals, data models, security controls, and request flows, see **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

---

## 1. Overview & Problem Statement

### The Problem
General-purpose ordering flows and ungrounded LLM wrappers suffer from three recurring failures in Indian food commerce:
1. **Silent Safety Violations**: Vegetarian, Jain (no onion, garlic, or root vegetables), eggetarian, and allergen restrictions (e.g., peanuts, tree nuts, dairy, gluten) are often treated as soft LLM prompt hints rather than deterministic server constraints.
2. **Allergen Opacity**: Unknown kitchen metadata is routinely presented as "safe" instead of explicitly separating verified/declared data from unverified items.
3. **Uncontrolled Autonomous Actions**: Tool-calling agents without strict confirmation tokens, snapshot hashing, and amount step-up gates risk placing wrong or high-value orders without explicit user review.

### The Solution
Twiggy Genie enforces a **single server-side domain and safety boundary** (`src/server/services/`) shared identically across the Next.js web UI, REST APIs (`/api/v1/*`), the Gemini / deterministic fallback Concierge (`/api/v1/concierge/messages`), and the authenticated remote MCP endpoint (`/api/mcp`).

---

## 2. Implemented Features

### Discovery, Regional Exploration & Editorial UI
- **Dual-Theme + Frosted Glassmorphism System**: Complete **Dark Mode** (obsidian/saffron/coral editorial palette), **Light Mode** (soft stone-neutral + terracotta palette), and **System** (`prefers-color-scheme`) preference switcher persisted in `localStorage` and cookie (`tg_theme`) with zero-flash `<head>` initialization.
- **Multi-City Restaurant & Dish Discovery (`/discover`)**: Filter across **18 restaurants** and **108 dishes** (with **145 allergen tags**) in **Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune** by search query, city, cuisine tag, max INR per dish, max prep time, open status, dietary hierarchy, excluded allergens, and sorting (`rating`, `prep_asc`, `price_asc`, `safe_desc`).
- **Regional Culinary Atlas (`/atlas`)**: Interactive city-hub explorer mapping regional culinary profiles directly to live seeded kitchens.
- **Restaurant Monograph & Safety Intelligence (`/restaurants/[slug]`)**: Menu categorized by dish category with **Ingredient Intelligence**, **Food Transparency Index** (0–100 completeness score with explicit non-safety disclaimer), and **Data Freshness** badges (`Fresh` / `Stale` / `Unknown`).
- **Dish Comparison (`/compare`)**: Side-by-side comparison of 2–3 dishes evaluating price, prep time, allergen confidence, safety status, and Smart Meal Match score.
- **Budget Meal Optimizer (`/optimizer`)**: Constructs valid single-restaurant meal combinations inside a user's INR cap while enforcing active dietary and allergen rules and computing full order pricing.

### Deterministic Safety & Ordering Guardrails
- **Strict Dietary Hierarchy**: `jain` $\subset$ `veg` $\subset$ `eggetarian` $\subset$ `non_veg`; request filters can tighten safety (`getStrictestDietary`) but never weaken a user's saved profile.
- **Jain Verification**: Dishes require `containsOnionGarlic === false` for strict Jain compliance; `null` (unknown) is flagged and blocked under Jain preferences.
- **10 Canonical Allergens + Unknown Separation**: `dairy`, `gluten`, `peanuts`, `tree_nuts`, `soy`, `eggs`, `shellfish`, `fish`, `sesame`, `mustard`. Dishes with `allergenConfidence === "unknown"` are separated under `needs_verification` and require explicit user acknowledgement before cart addition/preview when exclusions or checks apply.
- **Integer-Paise Pricing & Confirmation Lifecycle (`/cart`)**: All money stored strictly in integer paise (`₹2,000.00 = 200000 paise`). Preview generates a 10-minute single-use `confirmationId` (`cnf_...`, stored SHA-256 hashed) bound to a canonical `cartSnapshotHash`; modifying the cart automatically invalidates pending previews.
- **>₹2,000 Human-Only Step-Up Verification**: Orders strictly above `₹2,000` (`totalPaise > 200000`) require a separate `POST /api/v1/orders/confirm-high-value` acknowledgement returning `highValueConfirmationToken` (`hv_...`). `confirm_high_value` is strictly excluded from both AI and MCP tool allowlists.
- **Order Tracking & Lifecycle (`/orders`, `/orders/[id]`)**: Persistent order timeline (`confirmed` $\rightarrow$ `preparing` $\rightarrow$ `out_for_delivery` $\rightarrow$ `delivered`, plus `cancelled` from cancellable states `confirmed` / `preparing`).

### Agentic Concierge, Personalization & MCP
- **AI Concierge (`/concierge`)**: Server-Sent Events (SSE) streaming chat backed by `@google/genai` (25s per-round timeout, max 4 tool rounds) with automatic pre-stream fallback to a deterministic `local_fallback` intent/DAG engine when `GEMINI_API_KEY` is absent or unavailable.
- **Multi-Step DAG Task Planner (`AgentTaskPlan` / `AgentTaskStep`)**: Persisted plans up to 6 steps with `AiIdempotencyRecord` replay safety.
- **Consent-Gated Adaptive Food Memory (`FoodMemoryItem`)**: Explicit user opt-in toggle (`foodMemoryConsent`), add/edit/delete/clear controls, and sanitized injection into Concierge system context only when consented.
- **Agent Activity Timeline**: Audited chronological view of concierge & MCP tool calls (`allow` / `deny` / `error`).
- **Remote MCP Server (`/api/mcp`) & Token Manager (`/developers`)**: Stateless Streamable HTTP MCP server exposing **8 core tools** protected by SHA-256 hashed personal Bearer tokens (`tg_mcp_...`).
- **Reliability Dashboard (`/reliability`)**: Runs **30 deterministic evaluation cases (`EVAL-01`..`EVAL-30`)** via `/api/v1/evals` and persists historical `EvalRun` / `EvalResult` metrics.

---

## 3. Technology Stack

| Layer | Choice | Version / Notes |
|---|---|---|
| **Framework** | Next.js App Router + React + TypeScript | `next ^15`, `react ^19`, `typescript ^5` |
| **Styling & Icons** | Tailwind CSS v4 + CSS custom properties + Lucide Icons | `tailwindcss ^4`, `@tailwindcss/postcss ^4`, `lucide-react` |
| **ORM & Database** | Prisma ORM + PostgreSQL (Neon PostgreSQL) | `@prisma/client ^6`, `prisma ^6` (`prisma@6.19.3` locked in `package-lock.json`) |
| **AI SDK** | Official Google GenAI SDK | `@google/genai ^3.12.0` + built-in `local_fallback` |
| **MCP SDK** | Official MCP TypeScript SDK | `@modelcontextprotocol/sdk ^1.32.3` (`WebStandardStreamableHTTPServerTransport`) |
| **Validation** | Zod | `zod ^3.25.0` |
| **Testing & Tooling** | Vitest + ESLint 9 + tsx | `vitest ^3`, `eslint ^9`, `eslint-config-next ^15`, `tsx ^4` |

---

## 4. System Requirements

- **Node.js**: Active `v22 LTS` or `v26` (verified locally on `v26.13.1`; `package.json` includes `@types/node ^22`).
- **npm**: Compatible with Node.js installation.
- **PostgreSQL Database**: Accessible PostgreSQL instance (Neon PostgreSQL recommended for serverless/Vercel deployment, or local PostgreSQL). Because `prisma/schema.prisma` declares `provider = "postgresql"`, SQLite files (`file:./dev.db`) are **not** compatible with the current schema.
- **Optional**: Google Gemini API key (`GEMINI_API_KEY`) for live LLM mode; optional Chrome/Chromium only if running headless UI visual checks.

---

## 5. Installation & Environment Configuration

### Install Dependencies
```bash
git clone https://github.com/PraveenSeervi07/Twiggy-Genie.git
cd Twiggy-Genie
npm install
```
`postinstall` automatically runs `prisma generate`.

### Configure Environment Variables
```bash
cp .env.example .env
```
Edit `.env` with your local/development values (see [`.env.example`](./.env.example) for full rules and safe placeholders):

| Variable | Required | Default (`src/server/env.ts`) | Notes |
|---|---|---|---|
| `NODE_ENV` | Managed by Next.js | `"development"` | Enforces `postgresql://` or `postgres://` `DATABASE_URL` when `"production"` |
| `DATABASE_URL` | Yes | `"file:./dev.db"` (legacy fallback; schema requires PostgreSQL) | Use Neon **pooled (`-pooler.`)** URL with `?sslmode=require&pgbouncer=true` (`src/server/db.ts` auto-appends `pgbouncer=true` when missing) |
| `DIRECT_URL` | For migrations | Optional in `env.ts` | Required by `prisma/schema.prisma` `directUrl`; use Neon **direct (unpooled)** URL with `?sslmode=require` |
| `APP_ORIGIN` | Yes (for browser CSRF) | `"http://localhost:3000"` | Exact http(s) origin without trailing path/query/hash |
| `GEMINI_API_KEY` | Optional | Unset | Empty runs Concierge in `"local_fallback"` mode |
| `GEMINI_MODEL` | Optional | `"gemini-2.5-flash"` | Passed to `@google/genai` |
| `ENABLE_DEMO_CONTROLS` | Optional | `"true"` | `"true" \| "false"`; gates `/api/v1/orders/[id]/advance-demo` |
| `DEMO_USER_EMAIL` | Only to seed demo user | Unset | Used by `prisma/seed.ts` |
| `DEMO_USER_PASSWORD` | Only to seed demo user | Unset | >= 10 chars; if unset, `db:seed` skips demo user creation |
| `DEMO_USER_NAME` | Optional | `"Twiggy Genie Demo Diner"` | Used by `prisma/seed.ts` |

Additional optional overrides read directly outside `src/server/env.ts`:
- `DATA_FRESHNESS_MAX_AGE_HOURS` (`src/server/services/data-freshness.ts`, default `168` hours).
- `REMOTE_MCP_SERVERS_JSON` (`src/server/mcp/remote-mcp-client.ts`, optional allowlisted outbound remote MCP JSON config).

---

## 6. Database Setup, Migrations & Seeding

Active PostgreSQL baseline migrations live in [`prisma/migrations/`](./prisma/migrations) (`20261225143000_postgresql_baseline` with `migration_lock.toml` set to `provider = "postgresql"`). Legacy pre-migration SQLite migration folders are archived read-only in [`prisma/migrations-sqlite-backup/`](./prisma/migrations-sqlite-backup).

```bash
# 1. Generate Prisma Client
npm run db:generate

# 2. Apply committed PostgreSQL migrations to DATABASE_URL / DIRECT_URL
npm run db:deploy

# (Or for creating new migrations in local development)
npm run db:migrate

# 3. Seed idempotent catalog (18 restaurants, 108 dishes, 145 allergen tags)
#    plus optional demo user if DEMO_USER_EMAIL + >=10-char DEMO_USER_PASSWORD are set
npm run db:seed
```

> **Note:** `prisma/seed.ts` loads `.env` if present via `process.loadEnvFile` (Node 22+), seeds the demo user only when valid credentials exist in env, and calls `seedCatalog()` (`prisma/seed-catalog.ts`) with provenance `"curated_competition_seed"`.

---

## 7. Development, Build & Testing Commands

Every command below is verified against [`package.json`](./package.json):

| Command | Script | Purpose |
|---|---|---|
| `npm run dev` | `next dev` | Start Next.js development server (default `http://localhost:3000`) |
| `npm run build` | `prisma generate && next build` | Generate Prisma client and build production bundle |
| `npm run start` | `next start` | Serve production build locally |
| `npm run typecheck` | `tsc --noEmit` | Strict TypeScript type checking |
| `npm run lint` | `eslint .` | ESLint 9 checks across repository |
| `npm run test` | `vitest run` | Runs all tests in `tests/` (see integration caveats below) |
| `npx vitest run tests/unit` | Vitest targeted | Runs all 18 unit test suites (103 tests) |
| `npm run db:generate` | `prisma generate` | Regenerate Prisma Client |
| `npm run db:deploy` | `prisma migrate deploy` | Apply PostgreSQL migrations non-interactively |
| `npm run db:migrate` | `prisma migrate dev` | Run development migration workflow |
| `npm run db:seed` | `tsx prisma/seed.ts` | Run idempotent database seed |

### Current Verification Snapshot
Verified locally against the current workspace after the latest edits:
- **`npm run typecheck`**: Passed (0 errors).
- **`npm run lint`**: Passed (0 errors).
- **`npx vitest run tests/unit`**: Passed — **18 test files / 103 tests** (pure unit tests covering password crypto, safety hierarchy, pricing, CSRF/rate-limiting, env parsing, security headers, planner DAG, prompt safety, MCP token/AI safety, theme system).
- **`npm run build`**: Passed (`prisma generate && next build`).
- **Live local browser verification (`http://localhost:3005` headless Chrome CDP)**: Verified `GET /api/health` (`{"status":"ok","db":"up","aiMode":"gemini"}`), Dark / Light / System resolution, reload persistence (`localStorage` + `tg_theme`), active CSS `backdrop-filter`, zero console/hydration errors, and desktop (`1440x900`) / mobile (`375x812`) layout widths.
- **Database-backed Integration Suite Caveat**: `tests/integration/` contains 12 test files, of which **5 PostgreSQL-compatible suites** (`mcp-server.test.ts`, `eval-suite.test.ts`, `agent-planning.test.ts`, `food-memory.test.ts`, `activity-timeline.test.ts`) run against the configured `DATABASE_URL`, whereas **7 earlier Phase 1–4 suites** (`auth-flow.test.ts`, `cart-order-lifecycle.test.ts`, `catalog-preferences-api.test.ts`, `catalog-seed.test.ts`, `compare-and-optimizer.test.ts`, `concierge-security.test.ts`, `db-seed-health.test.ts`) still construct `file:` SQLite temporary databases and are therefore incompatible with the active PostgreSQL `schema.prisma` until refactored to ephemeral PostgreSQL schemas.

---

## 8. API Overview

All application endpoints live under [`src/app/api/`](./src/app/api):

| Domain | Endpoints | Auth Model |
|---|---|---|
| **Health** | `GET /api/health` | Public (`{ status, db, aiMode }`) |
| **Auth** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | Public (`register`/`login`) + `tg_session` cookie (`logout`/`me`) |
| **Preferences** | `GET`, `PATCH /api/v1/preferences` | Session (`tg_session`) |
| **Catalog & Intelligence** | `GET /api/v1/restaurants`, `GET /api/v1/restaurants/[slug]`, `POST /api/v1/recommendations`, `POST /api/v1/dishes/compare`, `POST /api/v1/budget-optimizer` | Public / Optional Session (tightened by saved profile when signed in) |
| **Cart** | `GET`, `DELETE /api/v1/cart`; `POST /api/v1/cart/items`; `PATCH`, `DELETE /api/v1/cart/items/[id]` | Session (`tg_session`) |
| **Orders & Confirmations** | `POST /api/v1/orders/preview`, `POST /api/v1/orders/confirm-high-value`, `GET`/`POST /api/v1/orders`, `GET /api/v1/orders/[id]`, `POST /api/v1/orders/[id]/cancel`, `POST /api/v1/orders/[id]/advance-demo` | Session (`tg_session`) + Same-Origin CSRF |
| **AI Concierge & Memory** | `GET`/`POST /api/v1/concierge/conversations`, `GET`/`DELETE /api/v1/concierge/conversations/[id]`, `POST /api/v1/concierge/messages` (SSE stream), `GET /api/v1/concierge/timeline`, `GET`/`POST`/`DELETE /api/v1/memory`, `PATCH`/`DELETE /api/v1/memory/[id]` | Session (`tg_session`) + Same-Origin CSRF |
| **MCP & Tokens** | `GET`/`POST`/`DELETE /api/v1/mcp-tokens`; `POST`/`GET`/`DELETE /api/mcp` | Session (`/api/v1/mcp-tokens`) / Bearer Token (`/api/mcp`) |
| **Evals** | `GET`, `POST /api/v1/evals`; `POST /api/eval/token` | Session (`/api/v1/evals`) / Public Rate-Limited (`/api/eval/token`) |

Success envelope: `{ "data": ..., "meta": { "requestId": "..." } }` (with selected endpoints such as `/api/health` and `/api/v1/evals` returning domain JSON directly).
Error envelope (`src/server/errors.ts`): `{ "error": { "code": "...", "message": "..." }, "meta": { "requestId": "..." } }`.

---

## 9. MCP Integration Overview

Twiggy Genie exposes a stateless Streamable HTTP MCP server at **`/mcp`** (with `/api/mcp` preserved as an alias) using `WebStandardStreamableHTTPServerTransport` from `@modelcontextprotocol/sdk`:

```http
POST /mcp
Authorization: Bearer <your_tg_mcp_token>
Content-Type: application/json
Accept: application/json, text/event-stream

{ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }
```

### Evaluation Token Endpoint (`POST /api/eval/token`)

For isolated automated evaluation harnesses, mint a fresh user with persisted dietary/allergen/city/budget preferences and receive an MCP Bearer token:

```http
POST /api/eval/token
Content-Type: application/json

{
  "diet": "veg",
  "allergens": ["peanuts", "dairy"],
  "city": "bengaluru",
  "budget": 500
}
```

Response (`201 Created`):

```json
{
  "token": "tg_mcp_<opaque_secret>"
}
```

- **Allowed `diet` values**: `"veg" | "jain" | "eggetarian" | "nonveg"` (`"nonveg"` maps to internal `"non_veg"`).
- **Authentication**: Generate or revoke personal tokens (`tg_mcp_<secret>`) on `/developers` via `/api/v1/mcp-tokens`, or mint isolated eval tokens via `POST /api/eval/token`. Tokens are stored strictly as SHA-256 hashes in `McpApiToken`, expire automatically, and resolve `principal.userId` server-side before tool execution.
- **Registered MCP Tools (`8`)**:
  1. `search_restaurants` — Multi-city restaurant discovery with dietary, allergen, rating, prep-time, open-status, and max-INR filters (`readOnlyHint: true`).
  2. `get_menu` — Categorized restaurant menu with dietary tags, allergen flags/confidence, and safety status (`readOnlyHint: true`).
  3. `add_to_cart` — Adds safe dishes to the authenticated user's cart with dietary/allergen blocking and single-restaurant conflict guard.
  4. `view_cart` — Returns persisted cart items, integer-paise subtotal/fees/total, and safety warnings (`readOnlyHint: true`).
  5. `preview_order` — Re-validates live availability/safety and issues a single-use, 10-minute `confirmationId` (`cnf_...`) bound to user + `cartSnapshotHash`.
  6. `place_order` — Atomically consumes an unexpired, unused `confirmationId` inside a PostgreSQL transaction to create the order (rejects missing/invalid/expired/reused/cross-user/invalidated IDs and enforces `>₹2,000` human step-up).
  7. `track_order` — Owner-scoped order status and timeline lookup by `orderId` or `orderNumber` (`readOnlyHint: true`).
  8. `cancel_order` — Owner-scoped cancellation from `confirmed` or `preparing` status (`destructiveHint: true`).
- **Intentional Exclusions**: `confirm_high_value` is never exposed over MCP (`>₹2,000` step-up confirmation must be performed by the human user on `/cart`), and `recommend_dishes` is registered only on the internal AI Concierge allowlist (`ALLOWED_TOOL_NAMES`).

### Round 2 End-to-End Evaluation (`scripts/run-round2-eval.ts`)

Run the 26-case end-to-end evaluation against a running production server (`PORT=3010 npm run start`):

```bash
EVAL_BASE_URL=http://127.0.0.1:3010 npx tsx scripts/run-round2-eval.ts
```

- **Latest Verified Run** ([`reports/round2-eval-report.json`](./reports/round2-eval-report.json), [`reports/round2-eval-report.md`](./reports/round2-eval-report.md)):
  - **Cases**: `26 / 26` passed (`100%`), `0` constraint violations across live HTTP `POST /api/eval/token`, `POST /mcp`, and deterministic `local_fallback` Concierge turns (discovery & ordering across 6 cities, dietary/allergen blocking, budget caps, ambiguous requests, prompt-injection containment, and confirmation replay/tamper checks).
  - **Latency & Tool Calls**: `avgToolCalls = 0.96`, `avgLatencyMs = 6015 ms`, `p95LatencyMs = 11373 ms` (includes remote Neon PostgreSQL RTT).
  - **API Cost**: `unavailable` (`local_fallback` executed with `$0` LLM calls; `@google/genai` streaming does not emit billing cost).

---

## 10. AI Architecture & Fallback Behavior

- **Gemini Live Path**: When `GEMINI_API_KEY` is configured, `runConciergeTurn` (`src/server/ai/orchestrator.ts`) streams responses via `@google/genai` (`GEMINI_MODEL`, default `gemini-2.5-flash`) with 9 allowlisted `FunctionDeclaration` tools, max 4 tool rounds, and a 25-second timeout per round.
- **Deterministic Offline Fallback (`local_fallback`)**: When `GEMINI_API_KEY` is missing or a pre-stream failure occurs (before any token or mutating call), execution seamlessly falls back to `parseLocalIntent` + `PlanCoordinator` + shared server services (`recommendDishes`, `searchRestaurants`, `cart-service`, `order-service`).
- **Stream Safety Invariant**: If a stream interrupts *after* tokens were emitted or mutating tools started, the orchestrator emits `STREAM_INTERRUPTED` cleanly and never splices fallback actions onto partial output.

---

## 11. Deployment Instructions (Vercel + Neon PostgreSQL)

1. Provision a **Neon PostgreSQL** database and copy both connection strings:
   - **Pooled URL (`-pooler.` host)** $\rightarrow$ `DATABASE_URL` (`?sslmode=require&pgbouncer=true`)
   - **Direct URL (non-pooler host)** $\rightarrow$ `DIRECT_URL` (`?sslmode=require`)
2. Configure environment variables in Vercel Project Settings (Production / Preview):
   - `NODE_ENV` (set automatically to `production` by Vercel)
   - `DATABASE_URL` (Neon pooled URL)
   - `DIRECT_URL` (Neon direct URL)
   - `APP_ORIGIN` (e.g., `https://your-app.vercel.app`)
   - `GEMINI_API_KEY` (optional; leave unset for `local_fallback`)
   - `GEMINI_MODEL` (`gemini-2.5-flash`)
   - `ENABLE_DEMO_CONTROLS` (`"false"` recommended for strict production, or `"true"` for hackathon judging demos)
3. Apply database migrations against Neon before or during deployment:
   ```bash
   npx prisma migrate deploy
   npx tsx prisma/seed.ts
   ```
   *(Ensure Vercel Build Command runs `npm run build`, which runs `prisma generate && next build`, and verify `GET /api/health` returns `200` with `{"status":"ok","db":"up",...}` after deploy.)*

---

## 12. Security Highlights

- **Password Hashing**: `crypto.scrypt` (`N=16384, r=8, p=1`, 16-byte random salt, 64-byte key) with `timingSafeEqual` verification and parameter bounds checks (`src/server/auth/password.ts`).
- **Opaque Session & Bearer Tokens**: Cryptographically random tokens (`32` bytes for sessions, `24` bytes for MCP & high-value tokens) hashed with SHA-256 before persistence; `HttpOnly`, `SameSite=Lax`, `Secure` (in production) `tg_session` cookies (`7`-day TTL).
- **CSRF & Rate Limiting**: Mutating routes enforce `assertSameOrigin` (`Origin` allowlist + `Sec-Fetch-Site: cross-site` denial) and per-process sliding-window rate limits (`RateLimiter` in `src/server/security/rate-limit.ts`).
- **Security Headers (`next.config.ts`)**: CSP (`default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`, and HSTS outside development.
- **Database Error Sanitization (`src/server/errors.ts`)**: Prisma initialization/pooler/schema codes map to `503 SERVICE_UNAVAILABLE` without leaking connection strings, credentials, or stack traces.

---

## 13. Screenshots & Visual Verification

Live dark/light/mobile screenshots were generated during local verification and visually inspected in headless Chrome CDP (`0` console/hydration errors across `1440x900` desktop and `375x812` mobile), though binary PNG captures are not committed to the Git repository:

- `[Placeholder: Dark Mode Hero & Frosted Navigation — docs/screenshots/dark-home.png]` *(not committed to repo)*
- `[Placeholder: Soft Neutral Light Mode Hero & Card Blur — docs/screenshots/light-home.png]` *(not committed to repo)*
- `[Placeholder: Multi-City Discovery & Filters — docs/screenshots/discover.png]` *(not committed to repo)*
- `[Placeholder: Regional Culinary Atlas Map & Concierge Studio — docs/screenshots/atlas-concierge.png]` *(not committed to repo)*

---

## 14. Project Structure

```text
Twiggy-Genie/
├── prisma/
│   ├── schema.prisma                  # 23 PostgreSQL models (`url` + `directUrl`)
│   ├── seed.ts                        # Idempotent demo user + catalog runner
│   ├── seed-catalog.ts                # 18 restaurants, 108 dishes, 145 allergens
│   ├── migrations/                    # Active PostgreSQL baseline migration
│   └── migrations-sqlite-backup/      # Archived legacy SQLite migrations
├── public/images/restaurants/         # 13 local restaurant photos (+ 5 typographic fallbacks)
├── src/
│   ├── app/                           # App Router pages + /api/v1/* + /api/mcp + /api/health
│   ├── components/                    # UI primitives, theme switcher, effects, feature clients
│   ├── lib/                           # Domain constants/pricing/orders + theme boot helpers
│   └── server/
│       ├── ai/                        # Gemini orchestrator, DAG planner, prompt safety, tools
│       ├── auth/                      # scrypt passphrase hashing, sessions, opaque tokens
│       ├── http/                      # JSON body validation & response helpers
│       ├── mcp/                       # MCP server registration, Bearer auth, remote client
│       ├── security/                  # CSRF origin check & sliding-window rate limiter
│       ├── services/                  # Shared business logic & safety policy engine
│       ├── validation/                # Zod schemas across all domains
│       ├── db.ts                      # Singleton PrismaClient + Neon pooler normalization
│       ├── env.ts                     # Zod server environment validation (`getServerEnv`)
│       └── errors.ts                  # Standardized ErrorEnvelope & Prisma error mapping
└── tests/
    ├── unit/                          # 18 pure unit test files (103 passing tests)
    └── integration/                   # 12 integration suites (5 PostgreSQL-ready; 7 legacy SQLite)
```

---

## 15. Known Limitations & Unverified Items

1. **Official India AI Open Dataset Missing**: The official competition dataset ZIP (restaurant/dish CSV/JSON, dataset README, and `intents.json` with 40 sample intents) is not present in this repository. Current catalog data (`18` restaurants, `108` dishes, `145` allergens) is `curated_competition_seed`.
2. **Legacy SQLite Integration Tests**: 7 older test files in `tests/integration/` spin up `file:` SQLite databases and need updating to target a test PostgreSQL schema before `npm run test` (`vitest run` across the entire directory) can pass cleanly.
3. **Deployed Vercel Production Verification**: The PostgreSQL connection fix (`pgbouncer=true` pooler normalization + `directUrl`), `/mcp`, `/api/eval/token`, PostgreSQL baseline migration, catalog seed, and Dual-Theme + Glassmorphism UI currently live in the uncommitted working tree on branch `chore/postgresql-production-db`. Live behavior on `https://twiggy-genie-ten-gray.vercel.app/` remains **unverified** until deployed with valid Neon `DATABASE_URL` and `DIRECT_URL` environment variables configured on Vercel.
4. **Simulated Commerce & ETA/Address Boundaries**: Pricing (including `5% GST (simulated)`), restaurant dataset (`curated_competition_seed`), order progression (`confirmed -> preparing -> out_for_delivery -> delivered` via `advance-demo`), and checkout confirmation gates are simulated competition commerce flows — there is **no** live payment gateway, third-party delivery courier integration, street-address book, or distance-based travel ETA (`estimatedMinutes` uses `avgPrepMinutes + 12` fixed offset).
4. **Per-Process Rate Limiter**: `src/server/security/rate-limit.ts` is an in-memory sliding-window map scoped per Node.js process/serverless instance rather than a shared distributed Redis store.
5. **Untrusted Catalog Data & Safety**: `FoodTransparencyReport` measures metadata completeness (`0–100`), **not** nutritional/allergen certification; dishes with `allergenConfidence === "unknown"` are never claimed allergen-free.
