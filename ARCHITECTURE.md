# Technical Architecture: Twiggy Genie

**Status:** Implemented Architecture (Branch: `chore/postgresql-production-db`)
**Stack:** Next.js 15 App Router · React 19 · TypeScript 5 · Tailwind CSS 4 · Prisma 6 (`postgresql`) · Neon PostgreSQL · `@google/genai` · `@modelcontextprotocol/sdk`

---

## 1. High-Level Architecture

Twiggy Genie is built around a **single-policy-source-of-truth** monolith inside Next.js App Router. Every entry point—Server Components, REST Route Handlers (`/api/v1/*`), the AI Concierge (`/api/v1/concierge/messages`), the Streamable HTTP MCP Server (`/api/mcp`), and the deterministic Evaluation Suite (`/api/v1/evals`)—calls the same domain service layer under `src/server/services/`.

```mermaid
flowchart TD
  subgraph Clients["Client Channels"]
    WEB["Web UI (Next.js App Router + Dual Theme)"]
    CONCIERGE_UI["Concierge Studio UI (SSE Client)"]
    MCP_CLIENT["External MCP Client (Bearer Token)"]
    DEV_EVAL["Reliability & Developers Console"]
  end

  subgraph Edge["HTTP & Auth Boundary"]
    AUTH_MW["Session Cookie (tg_session) / Bearer SHA-256"]
    CSRF_RL["Same-Origin CSRF + In-Process Rate Limiter + Zod"]
    REST_API["REST Handlers (/api/v1/*)"]
    CONCIERGE_API["SSE Handler (/api/v1/concierge/messages)"]
    MCP_API["Stateless Streamable HTTP (/api/mcp)"]
    HEALTH_API["Readiness Probe (/api/health)"]
  end

  subgraph AI["AI & Agentic Orchestration (src/server/ai/)"]
    ORCH["runConciergeTurn (Gemini Stream / Local Fallback)"]
    PLAN["PlanCoordinator (DAG Tasks & Steps)"]
    SAFETY_PROMPT["Prompt Hygiene & Redaction (prompt-safety.ts)"]
    EXEC["executeAuthorizedTool (Allowlist + AiIdempotencyRecord)"]
  end

  subgraph Services["Shared Domain Services (src/server/services/)"]
    CAT_SVC["Catalog, Comparison & Budget Optimizer"]
    SAFE_SVC["Safety Policy Engine (Dietary + Allergen)"]
    CART_SVC["Cart & Integer-Paise Pricing Service"]
    ORD_SVC["Preview Confirmation & Order Lifecycle"]
    AUTH_SVC["Auth, Preferences & Food Memory"]
    EVAL_SVC["Deterministic 30-Case Eval Grader"]
  end

  subgraph Data["Persistence Layer (src/server/db.ts)"]
    PRISMA["PrismaClient (pgbouncer=true normalization)"]
    PG[("Neon PostgreSQL (23 Models)")]
  end

  WEB --> REST_API
  CONCIERGE_UI --> CONCIERGE_API
  MCP_CLIENT --> MCP_API
  DEV_EVAL --> REST_API

  REST_API & CONCIERGE_API & MCP_API --> AUTH_MW --> CSRF_RL
  CONCIERGE_API --> ORCH
  ORCH --> SAFETY_PROMPT & PLAN & EXEC
  MCP_API --> EXEC
  EXEC --> CAT_SVC & CART_SVC & ORD_SVC & AUTH_SVC
  REST_API --> CAT_SVC & CART_SVC & ORD_SVC & AUTH_SVC & EVAL_SVC
  HEALTH_API --> PRISMA

  CAT_SVC & CART_SVC & ORD_SVC --> SAFE_SVC
  CAT_SVC & CART_SVC & ORD_SVC & AUTH_SVC & EVAL_SVC & PLAN --> PRISMA --> PG
```

### Core Architectural Invariants
1. **No Policy in UI or Prompts Alone**: Dietary hierarchies, allergen exclusions, integer-paise pricing, and order confirmation gates are enforced deterministically on the server regardless of client or LLM prompt behavior.
2. **Untrusted Data Containment**: Catalog descriptions, user notes, and tool outputs are wrapped via `wrapUntrustedToolPayload()` (`trustLevel: "untrusted_data_only"`) before being returned to Gemini.
3. **Human-Only High-Value Gate**: `confirm_high_value` is excluded from both Gemini (`GEMINI_FUNCTION_DECLARATIONS`) and MCP (`MCP_CORE_TOOL_NAMES`) allowlists.

---

## 2. Frontend Architecture & Dual-Theme System

- **Rendering Model**: React 19 with Next.js 15 App Router Server Components for data-fetching routes (`/`, `/discover`, `/atlas`, `/restaurants/[slug]`, `/orders`, `/orders/[id]`, `/preferences`, `/developers`, `/reliability`) paired with focused `"use client"` interactive components (`DiscoverExplorer`, `ConciergeWorkspace`, `CartClient`, `RegionalAtlasExplorer`, `BudgetOptimizerClient`, `CompareClient`, `McpTokenManager`, `ReliabilityDashboardClient`).
- **Dual-Theme + Glassmorphism (`src/app/globals.css`, `src/lib/theme/theme.ts`, `src/components/theme/`)**:
  - Supports `"dark"`, `"light"`, and `"system"` preferences via `ThemeProvider` and `ThemeSwitcher` (`role="radiogroup"`).
  - Tailwind v4 `@theme inline` maps semantic color tokens (`--color-surface-*`, `--color-ink-*`, `--color-accent-*`) to runtime CSS custom properties on `:root, [data-theme="dark"]` and `[data-theme="light"]`.
  - **Zero-Flash First Paint**: `RootLayout` reads the `tg_theme` cookie on SSR, and `THEME_INIT_SCRIPT` executes synchronously inside `<head>` to resolve `localStorage["tg-theme"]`, `tg_theme` cookie, and `prefers-color-scheme` before paint.
  - **Glass Utilities**: `.glass-nav`, `.glass-card`, `.glass-panel`, `.glass-pill`, `.glass-popover`, and `.glass-floating` apply calibrated `backdrop-filter: blur(...) saturate(...)`, hairline borders, and top-edge highlights across both themes.
- **Motion & Accessibility**: Effects (`TypewriterHeroPhrase`, `MouseParallaxAccents`, `Culinary3DShowcase`, `SpiralGallery`, `BlueprintReveal`, `LetterPortal`, `RiftTransition`, `GravityCollection`, `GravityPage`) honor `prefers-reduced-motion: reduce`.

---

## 3. Next.js App Router Structure

| Route | Component / Purpose | Auth |
|---|---|---|
| `/` | Editorial landing page, 3D showcase, city accordion, dietary seals | Public |
| `/discover` | Multi-city restaurant & dish discovery with filters and sorting | Public (profile-aware if signed in) |
| `/atlas` | Interactive Regional Culinary Atlas across 6 Indian hubs | Public |
| `/restaurants/[slug]` | Restaurant monograph, categorized menu, ingredient/transparency/freshness panels | Public (profile-aware if signed in) |
| `/compare` | Side-by-side comparison for 2–3 dishes | Public (profile-aware if signed in) |
| `/optimizer` | Single-restaurant meal combination optimizer within INR budget | Public (profile-aware if signed in) |
| `/concierge` | SSE streaming AI Concierge Studio, DAG plan tracker, food memory, activity timeline | Session-protected UI |
| `/cart` | Persisted cart, integer-paise breakdown, preview countdown, >₹2,000 step-up modal, checkout | Session-protected UI |
| `/orders` & `/orders/[id]` | Order history, status timeline (`OrderJourneyRoad`), cancellation, demo progression | Session-protected UI |
| `/preferences` | Saved default city, dietary preference, allergen exclusions, budget | Session-protected UI |
| `/developers` | Remote MCP endpoint quickstart and `McpTokenManager` | Session-protected UI |
| `/reliability` | 30-case deterministic eval runner and historical pass-rate/trend view | Session-protected UI |
| `/auth/sign-in` & `/auth/sign-up` | Passphrase login and account registration | Public |
| `/imprint` | Transparency, data provenance, and competition boundaries | Public |

---

## 4. API Architecture

All API handlers live under `src/app/api/`:
- **REST (`/api/v1/*`)**: Versioned JSON handlers using `readValidatedJson()` (`16 KB` default body limit + strict Zod schemas) and `okResponse()` / `toErrorResponse()`.
- **Streaming Concierge (`POST /api/v1/concierge/messages`)**: Returns `text/event-stream` (`Cache-Control: no-cache, no-transform`) emitting typed events: `meta`, `status`, `plan_created`, `plan_step_update`, `plan_completed`, `tool_result`, `token`, `notice`, `error`, and `done`.
- **MCP Endpoint (`/api/mcp`)**: `POST`, `GET`, and `DELETE` handled via `WebStandardStreamableHTTPServerTransport` with Bearer token auth and `60 req / 5 min` rate limiting.
- **Health (`GET /api/health`)**: `force-dynamic` readiness probe running `SELECT 1` via Prisma and returning `{ status: "ok" | "degraded", db: "up" | "down", aiMode: "gemini" | "local_fallback" }` (`200` or `503`).

---

## 5. Authentication & Session Management

- **Passphrase Hashing (`src/server/auth/password.ts`)**: `crypto.scrypt` (`N=16384`, `r=8`, `p=1`, 16-byte random salt, 64-byte derived key, `64 MiB` maxmem) serialized as `scrypt$N$r$p$saltHex$hashHex`. Verified with `timingSafeEqual` and safe parameter bounds. Minimum passphrase length: `10` characters (`max 256`, `max 1024 UTF-8 bytes`). Login runs a synthetic `DUMMY_PASSWORD_HASH` check when an email does not exist to reduce timing oracle variance.
- **Sessions (`src/server/auth/session.ts`)**: `createSession()` generates a `32`-byte opaque token (`generateOpaqueToken(32)`) and persists only its SHA-256 hex digest (`Session.tokenHash`) with a **7-day TTL**. Stored in `tg_session` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production). Logout revokes the row by setting `revokedAt`.
- **MCP Bearer Tokens (`src/server/mcp/mcp-auth.ts`)**: Issued on `/developers` via `/api/v1/mcp-tokens` (`tg_mcp_<24_bytes_base64url>`). Only `tokenPrefix` (`14` chars) and SHA-256 `tokenHash` are stored in `McpApiToken` (configurable TTL `1–90` days, default `30`).

---

## 6. Database Architecture (Neon PostgreSQL + Prisma)

- **Schema Provider (`prisma/schema.prisma`)**: `provider = "postgresql"` with `binaryTargets = ["native", "rhel-openssl-3.0.x"]`, `url = env("DATABASE_URL")`, and `directUrl = env("DIRECT_URL")`.
- **Money & Enums**: All currency fields (`pricePaise`, `subtotalPaise`, `taxPaise`, `packagingFeePaise`, `deliveryFeePaise`, `totalPaise`) are stored as `Int` paise (`₹2,000.00 = 200000`). Domain enums are stored as `String` and validated in TypeScript/Zod.
- **Neon Connection Management (`src/server/db.ts`)**:
  - `normalizePoolerDatabaseUrl()` inspects `DATABASE_URL`; if the host contains `-pooler.` (Neon PgBouncer transaction pooler) and lacks `pgbouncer=true`, it appends `pgbouncer=true` automatically to disable Prisma prepared statement caching conflicts.
  - `INTERACTIVE_TX_OPTIONS` configures `{ maxWait: 10_000, timeout: 25_000 }` on multi-query interactive transactions (`prisma.$transaction`) to prevent premature 5s timeouts over remote Neon network latency.
  - `DIRECT_URL` bypasses `-pooler.` for `prisma migrate deploy` DDL operations and advisory locks.
- **Migrations**: Active PostgreSQL baseline migration is `prisma/migrations/20261225143000_postgresql_baseline/` (`migration_lock.toml`: `provider = "postgresql"`). Legacy pre-migration SQLite migrations are archived in `prisma/migrations-sqlite-backup/`.

---

## 7. Prisma Models & Relationships (23 Models)

| Group | Models | Key Relationships & Constraints |
|---|---|---|
| **Auth & User (4)** | `User`, `UserAllergenExclusion`, `Session`, `McpApiToken` | `User.email` unique; `Session.tokenHash` & `McpApiToken.tokenHash` unique SHA-256 digests; cascade delete on user |
| **Catalog & Safety (3)** | `Restaurant`, `Dish`, `DishAllergen` | `Restaurant.slug` unique; `(restaurantId, slug)` unique on `Dish`; `(dishId, allergen, severity)` unique on `DishAllergen` |
| **Cart & Orders (6)** | `Cart`, `CartItem`, `OrderConfirmation`, `Order`, `OrderItem`, `OrderStatusEvent` | 1:1 `User <-> Cart`; `(cartId, dishId)` unique; `Order.confirmationIdRef` unique 1:1 with `OrderConfirmation.id` enforcing DB-level single-use |
| **Concierge (2)** | `Conversation`, `Message` | `Conversation` belongs to `User`; `Message` stores `mode`, `toolTraceJson`, `cardsJson` |
| **Evaluation & Audit (5)** | `EvalCase`, `EvalRun`, `EvalResult`, `AuditEvent`, `AiIdempotencyRecord` | `AiIdempotencyRecord` enforces `@@unique([userId, idempotencyKey])`; `AuditEvent` tracks `channel`, `action`, `outcome` |
| **Agent Planning (2)** | `AgentTaskPlan`, `AgentTaskStep` | `@@unique([userId, turnIdempotencyKey])` on plan; `@@unique([planId, stepIndex])` & `@@unique([planId, stepKey])` on steps |
| **Memory (1)** | `FoodMemoryItem` | `@@unique([userId, category, value])`; gated by `User.foodMemoryConsent` |

---

## 8. Gemini Integration & Local Fallback Behavior

`runConciergeTurn` (`src/server/ai/orchestrator.ts`) manages both live and offline execution:

- **Live Gemini Path (`mode: "gemini"`)**:
  - Activated when `GEMINI_API_KEY` is non-empty (`getAiMode()`).
  - Builds system instruction via `buildConciergeSystemInstruction()` containing the user's authoritative dietary preference, excluded allergens, default city, and consented `FoodMemoryItem` context (`<= 8` items).
  - Calls `client.models.generateContentStream()` (`@google/genai`, default model `gemini-2.5-flash`) with `temperature: 0.2`, `maxOutputTokens: 1024`, max `4` tool rounds, and a `25,000 ms` per-round timeout (`withTimeout`).
  - Function calls dispatch through `executeAuthorizedTool()` and return `wrapUntrustedToolPayload()` envelopes back to Gemini.
- **Pre-Stream vs. Mid-Stream Failure Handling**:
  - If Gemini fails **before** any token is emitted (`!emittedToken`), the orchestrator emits a `notice` event and falls back cleanly to `local_fallback` without duplicating already-completed mutating tool calls (`executedMutatingCalls`).
  - If Gemini fails **after** tokens were emitted (`emittedToken === true`), it sets `interrupted: true`, emits `STREAM_INTERRUPTED`, and **never** splices fallback text or re-runs mutating tools.
- **Deterministic Offline Fallback (`mode: "local_fallback"`)**:
  - Uses `parseLocalIntent()` (city aliases, dietary keywords, allergen exclusion cues, INR budget caps, order numbers `TG-YYYY-XXXXXX`, confirmation IDs `cnf_...`, dish/restaurant queries) and `parseMultiStepPlan()` + `PlanCoordinator` (max `6` steps, max `1` replan, cycle-checked DAG) backed by the exact same domain services.

---

## 9. MCP Server Architecture & Registered Tool Contracts

`src/app/api/mcp/route.ts` authenticates every request via `authenticateMcpBearerToken()` (`Authorization: Bearer <token>`) before instantiating `createTwiggyMcpServer(principal)` (`src/server/mcp/mcp-server.ts`) using `McpServer` + `WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })`.

```mermaid
sequenceDiagram
  autonumber
  participant Caller as Web Concierge / MCP Client
  participant Boundary as Auth + RateLimit + Tool Allowlist
  participant Gemini as Gemini Stream (Concierge only)
  participant Exec as executeAuthorizedTool
  participant Policy as SafetyPolicy + Services + DB

  alt Remote MCP Request (/api/mcp)
    Caller->>Boundary: POST /api/mcp (Bearer tg_mcp_...)
    Boundary->>Boundary: SHA-256 lookup McpApiToken -> principal.userId
    Boundary->>Exec: toolName in MCP_CORE_TOOL_NAMES (8 tools) + Zod args
  else Web Concierge Request (/api/v1/concierge/messages)
    Caller->>Boundary: POST message (tg_session cookie + CSRF check)
    Boundary->>Gemini: System instruction + 9 GEMINI_FUNCTION_DECLARATIONS
    Gemini-->>Exec: functionCall(name, args)
  end

  Exec->>Exec: Check isAllowedToolName + Zod schema + AiIdempotencyRecord
  Exec->>Policy: Load UserPreferences + resolveEffectivePolicy()
  Policy-->>Exec: Grounded DB result or AppError (422/409/403)
  Exec-->>Caller: Structured JSON / wrapUntrustedToolPayload + AuditEvent
```

### Exact Registered MCP Tools (`MCP_CORE_TOOL_NAMES` — 8 Tools)

| # | Tool Name | Mutating / Destructive | Key Validated Zod Input (`src/server/ai/tool-contracts.ts`) | Server Enforcement |
|---|---|---|---|---|
| 1 | `search_restaurants` | Read-only | `city?`, `query?`, `cuisine?`, `locality?`, `dietaryType?`, `excludeAllergens?`, `maxPriceInr?`, `maxPrepMinutes?`, `openOnly?`, `limit (1..20)`, `offset` | Intersects with saved user safety profile; never weakens restrictions |
| 2 | `get_menu` | Read-only | `restaurantSlug`, `dietaryType?`, `excludeAllergens?`, `maxPriceInr?`, `category?` | Returns categorized dishes + safety status + allergen confidence |
| 3 | `add_to_cart` | Mutating | `dishId`, `quantity (1..20)`, `notes?`, `replaceCartIfDifferentRestaurant`, `acknowledgeUnknownAllergens` | Blocks dietary/allergen violations (`422`), enforces single-restaurant cart |
| 4 | `view_cart` | Read-only | `{}` (strict empty object; no `userId` accepted) | Scoped to `principal.userId`; returns integer-paise pricing & warnings |
| 5 | `preview_order` | Mutating | `acknowledgeUnknownAllergens` | Re-validates live availability/safety; issues 10m hashed `confirmationId` (`cnf_...`) |
| 6 | `place_order` | Mutating & Destructive | `confirmationId`, `highValueConfirmationToken?` | Atomic `$transaction`: checks expiry, single-use, `cartSnapshotHash`, and `>₹2,000` token |
| 7 | `track_order` | Read-only | `orderIdOrNumber` | Owner-scoped lookup (`userId` + `id` or `orderNumber`) |
| 8 | `cancel_order` | Mutating & Destructive | `orderIdOrNumber`, `reason?` | Owner-scoped; allows cancellation only from `confirmed` or `preparing` |

*Note:* `recommend_dishes` is the 9th tool in `ALLOWED_TOOL_NAMES` / `GEMINI_FUNCTION_DECLARATIONS` for the AI Concierge, and `confirm_high_value` is forbidden from both AI and MCP allowlists. Outbound remote MCP calls are optionally supported via `src/server/mcp/remote-mcp-client.ts` (`REMOTE_MCP_SERVERS_JSON`, HTTPS/localhost only, allowlisted tools, 8s timeout).

---

## 10. Core Domain Flows

### Restaurant & Menu Discovery
- `searchRestaurants()` (`src/server/services/catalog-service.ts`) filters open status, city, locality, rating, prep time, cuisine tags, keyword (`q`), max INR price, and safety policy (`resolveEffectivePolicy`), then sorts by `rating` (default), `prep_asc`, `price_asc`, or `safe_desc`.
- `getRestaurantMenuBySlug()` separates dishes into `safeDishes`, `needsVerificationDishes` (`allergenConfidence === "unknown"`), and `restrictedCount`, attaching `IngredientIntelligenceReport`, `FoodTransparencyReport` (`0–100` completeness index with non-safety disclaimer), and `DataFreshnessIndicator` (`Fresh` / `Stale` / `Unknown`).

### Cart, Preview, Checkout & Order Lifecycle
1. **Cart (`src/server/services/cart-service.ts`)**: Enforces single-restaurant carts, max `20` per item, max distinct item limits, dietary/allergen blocking, unknown-allergen acknowledgement, and automatic invalidation (`invalidateActiveConfirmations`) whenever cart items or user preferences change.
2. **Pricing (`src/lib/domain/pricing.ts`)**: `subtotalPaise` + `5% GST (simulated)` (`Math.round(subtotalPaise * 500 / 10000)`) + `packagingFeePaise` + `deliveryFeePaise`. `requiresHighValueConfirmation = totalPaise > 200000`.
3. **Preview & High-Value Step-Up (`src/server/services/order-service.ts`)**: `previewOrder()` creates `OrderConfirmation` with SHA-256 `tokenHash`, canonical `cartSnapshotHash`, and 10-minute TTL (`CONFIRMATION_TTL_MS`). If `totalPaise > 200000`, the user must invoke `POST /api/v1/orders/confirm-high-value` with `acknowledgedTotalPaise === totalPaise` to mint `hv_...` (`highValueTokenHash`).
4. **Order Placement & Lifecycle**: `placeOrder()` executes inside `prisma.$transaction(..., INTERACTIVE_TX_OPTIONS)`, atomically claiming `OrderConfirmation` (`usedAt: null`), verifying `cartSnapshotHash` and `highValueTokenHash`, creating `Order` + `OrderItem` + initial `OrderStatusEvent`, and clearing `Cart`.

```mermaid
stateDiagram-v2
  [*] --> CartReady: Safe items in Cart
  CartReady --> PreviewActive: previewOrder() -> cnf_... (10m TTL)
  PreviewActive --> Invalidated: Cart or Preferences modified
  PreviewActive --> Expired: TTL > 10m
  PreviewActive --> HighValuePending: totalPaise > 200000
  HighValuePending --> HighValueVerified: Human UI confirm-high-value -> hv_...
  PreviewActive --> Confirmed: placeOrder(cnf_...) [<= ₹2,000]
  HighValueVerified --> Confirmed: placeOrder(cnf_..., hv_...) [> ₹2,000]

  Confirmed --> Preparing: Demo step
  Preparing --> OutForDelivery: Demo step
  OutForDelivery --> Delivered: Demo step
  Confirmed --> Cancelled: cancelOrder()
  Preparing --> Cancelled: cancelOrder()
  Delivered --> [*]
  Cancelled --> [*]
```

---

## 11. Personalization & Adaptive Food Memory

- `src/server/services/food-memory-service.ts` manages user-owned `FoodMemoryItem` records (`cuisine`, `category`, `dish`, `budget`, `note`) gated strictly by `User.foodMemoryConsent` (defaults to `false`).
- Disabling consent blocks new writes (`403 FORBIDDEN`) and excludes memory items from Gemini system instructions.
- `learnFromMessageIfConsented()` extracts explicit preferences only when consent is `true`; users can inspect, add, edit, delete, or clear all items via `/api/v1/memory` and `/concierge`.

---

## 12. Security Controls & Error Handling

- **CSRF (`src/server/security/csrf.ts`)**: State-changing routes enforce `assertSameOrigin()` against `APP_ORIGIN` and request `Host` / `X-Forwarded-Host`, rejecting `Sec-Fetch-Site: cross-site`.
- **Rate Limiting (`src/server/security/rate-limit.ts`)**: Bounded in-memory sliding-window `RateLimiter` (`maxKeys = 5000`) returning `429 RATE_LIMITED` with `Retry-After`.
- **Security Headers (`next.config.ts`)**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, CSP (`frame-ancestors 'none'`, `base-uri 'self'`), and production HSTS.
- **Error Envelope & Redaction (`src/server/errors.ts`)**: `AppError` maps domain errors cleanly (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `503`). `redactSensitiveString()` strips Bearer tokens, `tg_mcp_`, `tg_session`, `AIza...`, `cnf_`, and `hv_` tokens. Prisma connectivity/schema codes (`P1000`–`P1017`, `P2021`, `P2022`, `P2024`, `PrismaClientInitializationError`) return `503 SERVICE_UNAVAILABLE` without exposing credentials.

---

## 13. Deployment Architecture

- **Target Platform**: Vercel (Next.js App Router serverless functions + static assets) + **Neon PostgreSQL**.
- **Environment Split**:
  - `DATABASE_URL`: Neon `-pooler.` URL with `pgbouncer=true` for serverless query concurrency.
  - `DIRECT_URL`: Neon direct URL for `prisma migrate deploy`.
  - `APP_ORIGIN`: Production Vercel HTTPS origin for CSRF checks.
  - `GEMINI_API_KEY`: Optional; missing key cleanly activates `local_fallback` mode.
- **Verification Status**: Local `tsc --noEmit`, `eslint .`, `vitest run tests/unit` (`18` files / `103` tests), `npm run build`, and local Chrome CDP checks pass against Neon; live Vercel deployment on `https://twiggy-genie-ten-gray.vercel.app/` awaits commit/push/deploy of branch `chore/postgresql-production-db`.
