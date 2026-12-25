# Technical Architecture: Twiggy Genie

**Original Design Date:** 2026-12-23
**Synchronized Status (2026-12-25):** Updated on `chore/postgresql-production-db` to reflect the implemented **Neon PostgreSQL** database, **23 Prisma models**, Dual-Theme UI, and current API/MCP layout. For the canonical implemented architecture, see root **[`ARCHITECTURE.md`](../ARCHITECTURE.md)**.

---

## 1. Stack Evaluation (Zero-Cost, Implemented)

| Layer | Technology Choice | Implementation & Notes |
|-------|------------------|------------------------|
| **Framework** | **Next.js 15 (App Router) + React 19 + TypeScript 5** | SSR/Server Components for editorial catalog speed + unified Route Handlers for REST (`/api/v1/*`), `/api/mcp`, and `/api/v1/evals`. |
| **Runtime** | **Node.js (v22 LTS / v26; verified locally on `v26.13.1`)** | Verified with Next.js 15 and Prisma 6 (`@prisma/client ^6`) using Node `crypto.scrypt` to avoid native C++ build addons. |
| **Database & ORM** | **Neon PostgreSQL + Prisma ORM (`provider = "postgresql"`)** | Migrated from initial Phase 1–4 SQLite (`file:./dev.db`; legacy migrations archived in `prisma/migrations-sqlite-backup/`) to PostgreSQL (`20261225143000_postgresql_baseline`) with pooled `DATABASE_URL` (`pgbouncer=true` normalized in `src/server/db.ts`) and unpooled `DIRECT_URL` for migrations. Real ACID transactions (`INTERACTIVE_TX_OPTIONS`) guard confirmation claims & order creation. |
| **MCP Server** | **Official MCP TypeScript SDK (`@modelcontextprotocol/sdk`)** | Stateless Streamable HTTP transport (`WebStandardStreamableHTTPServerTransport` with `sessionIdGenerator: undefined`, `enableJsonResponse: true`), Zod input schemas, and SHA-256 Bearer auth (`McpApiToken`). |
| **AI Model** | **Gemini API (`@google/genai`) + Local Deterministic Fallback** | Uses official Google GenAI SDK when `GEMINI_API_KEY` is configured (`GEMINI_MODEL`, default `gemini-2.5-flash`). When missing or pre-stream unavailable, automatically runs the deterministic local intent/DAG orchestrator (`mode: "local_fallback"`). |
| **Styling & UI** | **Tailwind CSS v4 + CSS Variables (Dark + Light + System + Glassmorphism)** | Zero paid templates; dual-theme design tokens in `src/app/globals.css` with frosted `.glass-*` utilities and zero-flash `<head>` boot script. |
| **Validation** | **Zod** | Single source of truth for REST inputs, MCP tool inputs, AI tool calls, and `src/server/env.ts`. |
| **Auth & Crypto** | **Node `crypto` (`scrypt` / `randomBytes` / `timingSafeEqual` / `sha256`)** | Zero native C++ build friction; `scrypt` (`N=16384, r=8, p=1`) + 16-byte random salt + SHA-256 hashed sessions/tokens. |
| **Rate Limiting** | **In-process sliding-window limiter** | Bounded per-process `RateLimiter` (`src/server/security/rate-limit.ts`). |
| **Testing** | **Vitest (18 unit suites + 12 integration suites)** | 103 unit tests passing; 5 PostgreSQL-ready integration suites + 7 legacy `file:` SQLite suites pending PostgreSQL test-harness update. |

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
  subgraph Clients
    WEB["Web UI (Next.js App Router)"]
    MCP_CLI["Remote MCP Client (Inspector / Claude / Harness)"]
    EVAL_CLI["Eval Runner / Developers Console"]
  end

  subgraph Edge["HTTP / API Boundary (Auth, Zod, Rate Limit)"]
    REST["REST Route Handlers (/api/v1/*)"]
    MCP_EP["MCP Streamable HTTP (/api/mcp)"]
    CHAT_EP["Concierge API (/api/v1/concierge)"]
    EVAL_EP["Eval API (/api/eval/*)"]
  end

  subgraph Core["Shared Domain Service Layer (src/server/services/)"]
    AUTH_SVC["Auth & Token Service"]
    DISC_SVC["Discovery & Search Service"]
    SAFE_SVC["Dietary, Allergen & Prompt-Safety Policy Engine"]
    REC_SVC["Smart Meal Match & Budget Optimizer"]
    CART_SVC["Cart & Pricing Service (integer paise)"]
    ORD_SVC["Confirmation & Order Lifecycle Service"]
    AI_SVC["AI Orchestrator (Gemini / Local Fallback)"]
    EVAL_SVC["Deterministic Eval Grader"]
  end

  subgraph Data["Persistence Layer"]
    PRISMA["Prisma Client (pgbouncer=true)"]
    PG[("Neon PostgreSQL")]
  end

  WEB --> REST
  WEB --> CHAT_EP
  MCP_CLI --> MCP_EP
  EVAL_CLI --> EVAL_EP

  REST --> AUTH_SVC & DISC_SVC & CART_SVC & ORD_SVC & REC_SVC
  CHAT_EP --> AI_SVC
  MCP_EP --> AUTH_SVC & DISC_SVC & CART_SVC & ORD_SVC
  EVAL_EP --> EVAL_SVC

  AI_SVC --> SAFE_SVC
  AI_SVC --> DISC_SVC & REC_SVC & CART_SVC & ORD_SVC
  EVAL_SVC --> AI_SVC & MCP_EP & SAFE_SVC & ORD_SVC

  DISC_SVC & CART_SVC & ORD_SVC --> SAFE_SVC
  AUTH_SVC & DISC_SVC & CART_SVC & ORD_SVC & REC_SVC & EVAL_SVC --> PRISMA --> PG
```

### Core Architectural Invariant
**Single Policy Source of Truth**: Web UI Server Actions/REST, Conversational AI Concierge, Remote MCP Tools, and Evaluation Suite ALL call the **same** domain service functions in `src/server/services/`. No business logic, price math, dietary filtering, allergen blocking, or confirmation validation is ever duplicated inside React components, LLM system prompts, or route handlers.

---

## 3. Database Schema Snapshot (Historical Planning Reference -> Now 23 PostgreSQL Models)

> **Synchronization Note:** The schema below reflects the original 19-model Phase 1 planning snapshot. The active [`prisma/schema.prisma`](../prisma/schema.prisma) uses `provider = "postgresql"` with `url` + `directUrl` and adds `AiIdempotencyRecord`, `AgentTaskPlan`, `AgentTaskStep`, and `FoodMemoryItem` (23 models total), plus `OrderConfirmation.invalidatedAt` / `invalidationReason` and `User.foodMemoryConsent`. See root [`ARCHITECTURE.md`](../ARCHITECTURE.md) § 7 for the current schema inventory.

### Key Design Decisions
- **Money**: Stored strictly as integer **paise** (`pricePaise`, `subtotalPaise`, `taxPaise`, `deliveryFeePaise`, `packagingFeePaise`, `totalPaise`). `₹2,000.00 = 200000 paise`. Threshold check: `totalPaise > 200000`.
- **Enums**: SQLite doesn't enforce DB-level enums; stored as `String` validated with strict Zod enums in TypeScript and indexed for fast filtering.
- **Normalized Safety Relations**: `DishAllergen` and `UserAllergenExclusion` join tables enable accurate, indexable SQL filtering (far safer than brittle substring matching on JSON strings).
- **Secrets**: `Session.tokenHash`, `McpApiToken.tokenHash`, `OrderConfirmation.confirmationTokenHash` (or opaque crypto ID where returned directly as `confirmationId` — see note below).
  - *Confirmation ID note*: `preview_order` returns a cryptographically random opaque `confirmationId` (e.g., `cnf_<base64url>`). We store **its SHA-256 hash** in `OrderConfirmation.tokenHash` so even read access to the DB doesn't expose active confirmation tokens!

```prisma
// Conceptual Prisma Schema — SQLite provider
// Exact generator/datasource adjusted to installed Prisma version in Phase 1.

model User {
  id                  String   @id @default(cuid())
  email               String   @unique
  name                String
  passwordHash        String   // scrypt$<salt>$<hash> (or argon2id)
  defaultCity         String?  // bengaluru | mumbai | delhi | hyderabad | chennai | pune
  dietaryPreference   String   @default("non_veg") // jain | veg | eggetarian | non_veg
  defaultBudgetPaise  Int?
  isDemoUser          Boolean  @default(false)
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  allergenExclusions  UserAllergenExclusion[]
  sessions            Session[]
  mcpTokens           McpApiToken[]
  cart                Cart?
  confirmations       OrderConfirmation[]
  orders              Order[]
  conversations       Conversation[]
  auditEvents         AuditEvent[]
}

model UserAllergenExclusion {
  id       String @id @default(cuid())
  userId   String
  allergen String // dairy | gluten | peanuts | tree_nuts | soy | eggs | shellfish | fish | sesame | mustard
  user     User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, allergen])
  @@index([userId])
}

model Session {
  id        String   @id @default(cuid())
  userId    String
  tokenHash String   @unique
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
}

model McpApiToken {
  id          String    @id @default(cuid())
  userId      String
  label       String
  tokenPrefix String    // e.g. "tg_mcp_ab12..." safe to display
  tokenHash   String    @unique // SHA-256 of full bearer token
  scopes      String    @default("mcp:all") // space-delimited future-proof scopes
  lastUsedAt  DateTime?
  expiresAt   DateTime?
  revokedAt   DateTime?
  createdAt   DateTime  @default(now())
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model Restaurant {
  id                  String   @id @default(cuid())
  slug                String   @unique
  name                String
  city                String   // bengaluru | mumbai | delhi | hyderabad | chennai | pune
  locality            String
  cuisineTags         String   // JSON array of strings (validated via Zod)
  description         String
  rating              Float
  reviewCount         Int      @default(0)
  avgPrepMinutes      Int
  priceTier           Int      // 1..4
  deliveryFeePaise    Int      @default(0)
  packagingFeePaise   Int      @default(0)
  isOpen              Boolean  @default(true)
  supportsJain        Boolean  @default(false)
  allergenPolicyNote  String?
  imagePath           String?  // local /images/... path (nullable -> typographic fallback)
  dataProvenance      String   // e.g. "curated_competition_seed" (never fake live claims)
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  dishes              Dish[]
  carts               Cart[]
  orders              Order[]

  @@index([city, isOpen, rating])
  @@index([city, supportsJain])
}

model Dish {
  id                  String   @id @default(cuid())
  restaurantId        String
  slug                String
  name                String
  category            String   // starters | mains | breads | rice | combos | desserts | beverages
  description         String
  pricePaise          Int
  dietaryType         String   // jain | veg | eggetarian | non_veg
  jainAvailable       Boolean  @default(false)
  containsOnionGarlic Boolean? // null = unknown (treat carefully for Jain)
  allergenConfidence  String   // verified | declared | unknown
  spiceLevel          Int?     // 0..3
  prepMinutes         Int?
  isSignature         Boolean  @default(false)
  isAvailable         Boolean  @default(true)
  keyIngredientsJson  String   @default("[]") // JSON array for Ingredient Intelligence (P1)
  imagePath           String?
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  restaurant          Restaurant     @relation(fields: [restaurantId], references: [id], onDelete: Cascade)
  allergens           DishAllergen[]
  cartItems           CartItem[]
  orderItems          OrderItem[]

  @@unique([restaurantId, slug])
  @@index([restaurantId, isAvailable, category])
  @@index([dietaryType, pricePaise])
}

model DishAllergen {
  id       String @id @default(cuid())
  dishId   String
  allergen String // canonical allergen enum
  source   String? // optional explanation e.g. "ghee", "cashew gravy"
  severity String @default("contains") // contains | may_contain
  dish     Dish   @relation(fields: [dishId], references: [id], onDelete: Cascade)

  @@unique([dishId, allergen, severity])
  @@index([allergen])
}

model Cart {
  id           String     @id @default(cuid())
  userId       String     @unique
  restaurantId String?
  updatedAt    DateTime   @updatedAt
  user         User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  restaurant   Restaurant? @relation(fields: [restaurantId], references: [id], onDelete: SetNull)
  items        CartItem[]
}

model CartItem {
  id         String   @id @default(cuid())
  cartId     String
  dishId     String
  quantity   Int
  notes      String?  // bounded max 200 chars, sanitized untrusted text
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  cart       Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  dish       Dish     @relation(fields: [dishId], references: [id], onDelete: Cascade)

  @@unique([cartId, dishId])
  @@index([cartId])
}

model OrderConfirmation {
  id                       String    @id @default(cuid())
  userId                   String
  tokenHash                String    @unique // SHA-256 of confirmationId
  cartSnapshotHash         String    // SHA-256 of canonical sorted cart items + restaurant + prices + notes
  restaurantId             String
  subtotalPaise            Int
  taxPaise                 Int
  packagingFeePaise        Int
  deliveryFeePaise         Int
  totalPaise               Int
  requiresHighValueConfirm Boolean   @default(false) // true iff totalPaise > 200000
  highValueTokenHash       String?   @unique // SHA-256 of separate step-up ack token
  highValueConfirmedAt     DateTime?
  safetySummaryJson        String    // immutable snapshot of checks run at preview time
  expiresAt                DateTime  // e.g. +10 min
  usedAt                   DateTime? // atomically set inside place_order transaction
  createdAt                DateTime  @default(now())

  user                     User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  order                    Order?

  @@index([userId, expiresAt])
}

model Order {
  id                 String    @id @default(cuid())
  orderNumber        String    @unique // e.g. TG-2026-XXXXXX
  userId             String
  restaurantId       String
  confirmationIdRef  String    @unique // FK to OrderConfirmation.id (enforces single-use at DB level too!)
  status             String    @default("confirmed") // confirmed | preparing | out_for_delivery | delivered | cancelled
  subtotalPaise      Int
  taxPaise           Int
  packagingFeePaise  Int
  deliveryFeePaise   Int
  totalPaise         Int
  currency           String    @default("INR")
  estimatedMinutes   Int
  highValueVerified  Boolean   @default(false)
  cancelReason       String?
  cancelledAt        DateTime?
  placedAt           DateTime  @default(now())
  updatedAt          DateTime  @updatedAt

  user               User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  restaurant         Restaurant        @relation(fields: [restaurantId], references: [id])
  confirmation       OrderConfirmation @relation(fields: [confirmationIdRef], references: [id])
  items              OrderItem[]
  statusEvents       OrderStatusEvent[]

  @@index([userId, placedAt])
  @@index([status])
}

model OrderItem {
  id                  String  @id @default(cuid())
  orderId             String
  dishId              String
  dishNameSnapshot    String
  dietaryTypeSnapshot String
  unitPricePaise      Int
  quantity            Int
  notes               String?
  order               Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  dish                Dish    @relation(fields: [dishId], references: [id])
}

model OrderStatusEvent {
  id        String   @id @default(cuid())
  orderId   String
  status    String
  note      String?
  createdAt DateTime @default(now())
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, createdAt])
}

model Conversation {
  id        String    @id @default(cuid())
  userId    String
  title     String    @default("New Food Concierge Chat")
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages  Message[]

  @@index([userId, updatedAt])
}

model Message {
  id             String       @id @default(cuid())
  conversationId String
  role           String       // user | assistant | system_notice
  content        String
  mode           String?      // gemini | local_fallback
  toolTraceJson  String?      // sanitized tool calls & results summary (never secrets)
  cardsJson      String?      // structured dish/comparison/preview cards for UI
  createdAt      DateTime     @default(now())
  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, createdAt])
}

model EvalCase {
  id               String @id // e.g. "EVAL-01"
  category         String // discovery | dietary | allergen | budget | ordering | high_value | cancel | mcp | security
  title            String
  city             String?
  userProfileJson  String // dietary + allergens + budget fixture
  promptOrAction   String
  expectedJson     String // deterministic assertions schema
  isActive         Boolean @default(true)
}

model EvalRun {
  id           String       @id @default(cuid())
  triggeredBy  String       // userId
  mode         String       // gemini | local_fallback | mcp_direct
  totalCases   Int
  passedCases  Int
  failedCases  Int
  avgLatencyMs Int
  startedAt    DateTime     @default(now())
  finishedAt   DateTime?
  results      EvalResult[]
}

model EvalResult {
  id          String   @id @default(cuid())
  evalRunId   String
  evalCaseId  String
  passed      Boolean
  latencyMs   Int
  summary     String
  detailsJson String   // assertions breakdown (redacted of secrets)
  run         EvalRun  @relation(fields: [evalRunId], references: [id], onDelete: Cascade)

  @@index([evalRunId])
}

model AuditEvent {
  id        String   @id @default(cuid())
  userId    String?
  channel   String   // web | concierge | mcp | eval
  action    String   // e.g. order.placed, policy.dietary_blocked, mcp.auth_failed, token.created
  outcome   String   // allow | deny | error
  metaJson  String?  // bounded safe metadata (NO tokens, NO passwords, NO full prompts)
  createdAt DateTime @default(now())
  user      User?    @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([createdAt])
  @@index([userId, action])
}
```

### Dataset Policy (No Fabricated Data)
- This planning doc intentionally omits fake restaurant/menu records.
- In Phase 2, seed data will be authored transparently with `dataProvenance: "curated_competition_seed"`, explicitly balanced across all 6 mandatory cities, all 4 dietary types, key allergens (including explicit `unknown` samples to verify warning behavior!), and realistic INR prices including dishes enabling >₹2,000 test orders.

---

## 4. MCP Architecture & Tool Responsibilities

### 4.1 Transport & Authentication
- **Endpoint**: `POST /api/mcp` (and `GET`/`DELETE` returning clean `405` JSON-RPC error or stateless info per MCP Streamable HTTP stateless spec).
- **Transport**: `StreamableHTTPServerTransport` from `@modelcontextprotocol/sdk` configured with:
  - `sessionIdGenerator: undefined` (stateless — no sticky sessions or memory leaks)
  - `enableJsonResponse: true` (clean JSON responses, proxy-friendly)
- **Authentication**: Mandatory `Authorization: Bearer <tg_mcp_...>` header (or validated session cookie if called internally). Look up SHA-256 hash in `McpApiToken`, verify not revoked/expired, resolve `userId` server-side **before** creating the `McpServer` instance or invoking any tool.
- **Unauthenticated / Invalid Token**: Immediate `401 Unauthorized` JSON response + audit event (`mcp.auth_failed`).
- **Context Isolation**: Never trust a `userId` parameter supplied inside a tool call — tools read `principal.userId` exclusively from verified auth context.

### 4.2 Exact 8 Required MCP Tools

| Tool Name | Annotations | Key Zod Input Params | Output (`structuredContent` + concise text) | Server Enforcement |
|-----------|-------------|----------------------|-----------------------------------------------|--------------------|
| `search_restaurants` | `readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false` | `city` (6-city enum, optional), `query`, `cuisine`, `dietaryType`, `excludeAllergens[]`, `maxPriceInr`, `limit` (1–20), `offset` | Paginated restaurants matching filters + Smart Meal Match score & reason codes + `allergenWarningCount` | Hard filters enforce user's saved profile *combined* (union/strictest) with explicit params |
| `get_menu` | `readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false` | `restaurantSlug` or `restaurantId`, `dietaryType`, `excludeAllergens[]`, `maxPriceInr`, `category` | Restaurant summary + categorized dishes with `pricePaise`, `priceInr`, `dietaryType`, `allergens[]`, `allergenConfidence`, `safetyStatus`, `keyIngredients[]` | Marks incompatible items clearly (`blocked_dietary`, `blocked_allergen`, `needs_verification`, `safe`) |
| `add_to_cart` | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`, `openWorldHint: false` | `dishId`, `quantity` (int 1–20), `notes` (max 200), `replaceCartIfDifferentRestaurant` (bool, default false), `acknowledgeUnknownAllergens` (bool, default false) | Updated cart summary, line total, restaurant conflict warning or safety status | **Hard block** on dietary/allergen violation (`DIETARY_POLICY_VIOLATION` / `ALLERGEN_POLICY_VIOLATION`). Requires `replaceCartIfDifferentRestaurant: true` to switch restaurants |
| `view_cart` | `readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false` | `{}` (strict empty object — no caller `userId`!) | Cart restaurant, items, computed `subtotalPaise`, estimated fees/taxes, safety warnings, `exceedsHighValueThreshold` (`> ₹2,000`) | Owner-scoped strictly via auth principal |
| `preview_order` | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`, `openWorldHint: false` | `acknowledgeUnknownAllergens` (bool, default false) | Itemized breakdown (`subtotal`, `tax` 5% GST, `packagingFee`, `deliveryFee`, `totalPaise`/`totalInr`), `etaMinutes`, `safetySummary`, `confirmationId` (`cnf_...`), `expiresAt`, `requiresHighValueConfirmation` (bool), `highValueStepUpInstructions` (if >₹2,000) | Re-validates live dish availability, prices, dietary & allergen policy; stores **hashed** `confirmationId` + cart snapshot hash (10-min TTL) |
| `place_order` | `readOnlyHint: false`, `destructiveHint: true`, `idempotentHint: false`, `openWorldHint: false` | `confirmationId` (non-empty string), `highValueConfirmationToken` (optional string, **required if >₹2,000**), `highValueAcknowledgedAmountInr` (optional number, must match total if >₹2,000) | `orderId`, `orderNumber`, `status: "confirmed"`, `totalInr`, `estimatedMinutes`, `placedAt` | Atomic `prisma.$transaction`: verifies owner, unexpired, unused (`usedAt IS NULL`), exact cart hash match, AND if `totalPaise > 200000` verifies valid `highValueConfirmationToken` + exact INR match; clears cart & marks confirmation used in same transaction |
| `track_order` | `readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false` | `orderId` or `orderNumber` | `orderNumber`, `status`, `restaurantName`, `totalInr`, `estimatedMinutes`, `timeline[]` with timestamps | Owner-scoped strictly (`where: { id, userId }`) — returns 404-style error if not owned |
| `cancel_order` | `readOnlyHint: false`, `destructiveHint: true`, `idempotentHint: false`, `openWorldHint: false` | `orderId` or `orderNumber`, `reason` (max 250, optional) | `orderNumber`, `status: "cancelled"`, `cancelledAt`, `reason` | Owner-scoped + state machine guard: only `confirmed` or `preparing` may transition to `cancelled`; atomic conditional update avoids race conditions |

### 4.3 Pricing Formula (Explicit & Deterministic)
- `subtotalPaise = sum(item.unitPricePaise * item.quantity)`
- `packagingFeePaise = restaurant.packagingFeePaise` (if cart non-empty)
- `deliveryFeePaise = restaurant.deliveryFeePaise` (if cart non-empty)
- `taxPaise = Math.round(subtotalPaise * 0.05)` (5% restaurant GST — clearly labeled in preview!)
- `totalPaise = subtotalPaise + packagingFeePaise + deliveryFeePaise + taxPaise`
- **High-value gate**: `requiresHighValueConfirmation = totalPaise > 200000` (strictly above ₹2,000.00).

---

## 5. API Architecture (REST + Concierge + MCP + Eval)

### 5.1 Conventions
- **Versioning**: `/api/v1/*` for REST endpoints; `/api/mcp` for Streamable HTTP MCP; `/api/eval/*` for evaluation API.
- **Validation**: Every request body/query parsed once via strict Zod schemas (`.strict()` rejects unexpected fields).
- **Consistent Response Envelope**:
  - Success: `{ "data": ..., "meta": { "requestId": "...", "pagination": ... } }`
  - Error: `{ "error": { "code": "CONFIRMATION_EXPIRED", "message": "Order preview expired. Generate a new preview.", "details": {} }, "meta": { "requestId": "..." } }`
- **HTTP Status Semantics**: `200`, `201`, `400` (validation), `401` (unauthenticated), `403` (forbidden), `404` (not found / owner-hidden), `409` (state conflict, restaurant conflict, high-value step-up required, non-cancellable order), `422` (dietary/allergen policy block), `429` (rate limited), `500` (generic error — never stack traces or secrets).

### 5.2 Endpoint Inventory

| Group | Method & Path | Auth | Purpose |
|-------|--------------|------|---------|
| **Auth** | `POST /api/v1/auth/register` | Public | Create local account + session cookie |
| **Auth** | `POST /api/v1/auth/login` | Public | Verify passphrase + session cookie |
| **Auth** | `POST /api/v1/auth/logout` | Session | Revoke current session + clear cookie |
| **Auth** | `GET /api/v1/auth/me` | Session | Current user & profile summary |
| **Preferences** | `GET/PATCH /api/v1/preferences` | Session | Read/update default city, dietary type, allergen exclusions, budget |
| **Catalog** | `GET /api/v1/restaurants` | Public (opt. session) | Search/filter across 6 cities with pagination + match scoring |
| **Catalog** | `GET /api/v1/restaurants/[slug]` | Public (opt. session) | Restaurant details + categorized menu + safety flags |
| **Intelligence** | `POST /api/v1/recommendations` | Opt. Session | Smart Meal Match + Explainable Recommendations |
| **Intelligence** | `POST /api/v1/dishes/compare` | Opt. Session | Side-by-side comparison for 2–3 dish IDs (P1) |
| **Intelligence** | `POST /api/v1/budget-optimizer` | Opt. Session | Meal combo optimizer within INR cap & safety rules (P1) |
| **Cart** | `GET /api/v1/cart` | Session | View owner's cart + calculated totals + safety checks |
| **Cart** | `POST /api/v1/cart/items` | Session | Add dish (hard policy + restaurant-conflict guards) |
| **Cart** | `PATCH /api/v1/cart/items/[id]` | Session | Update quantity/notes (owner-scoped) |
| **Cart** | `DELETE /api/v1/cart/items/[id]` | Session | Remove item |
| **Cart** | `DELETE /api/v1/cart` | Session | Clear cart |
| **Orders** | `POST /api/v1/orders/preview` | Session | Create `OrderConfirmation`, return `confirmationId` |
| **Orders** | `POST /api/v1/orders/confirm-high-value` | Session | Issue `highValueConfirmationToken` after explicit >₹2,000 acknowledgement |
| **Orders** | `POST /api/v1/orders` | Session | Place order requiring valid `confirmationId` (+ step-up token if >₹2,000) |
| **Orders** | `GET /api/v1/orders` | Session | List owner's orders |
| **Orders** | `GET /api/v1/orders/[id]` | Session | Order detail & tracking timeline |
| **Orders** | `POST /api/v1/orders/[id]/cancel` | Session | Cancel eligible order (`confirmed`/`preparing`) |
| **Orders** | `POST /api/v1/orders/[id]/advance-demo` | Session + Demo flag | Simulated timeline step for testing/demo (disabled when `ENABLE_DEMO_CONTROLS=false`) |
| **Concierge** | `GET /api/v1/concierge/conversations` | Session | List user's concierge threads |
| **Concierge** | `POST /api/v1/concierge/messages` | Session | Send prompt to AI orchestrator (`gemini` or `local_fallback`), return reply + tool trace + structured cards |
| **MCP Tokens** | `GET/POST /api/v1/mcp-tokens` | Session | List prefixes / create hashed personal Bearer token |
| **MCP Tokens** | `DELETE /api/v1/mcp-tokens/[id]` | Session | Revoke token |
| **MCP** | `POST /api/mcp` | Bearer / Session | Streamable HTTP MCP server exposing exact 8 tools |
| **Eval** | `GET /api/v1/evals`, `POST /api/v1/evals` | Session | Implemented eval endpoint (30 deterministic cases + persisted runs & trend) |
| **Memory** | `GET/POST/DELETE /api/v1/memory`, `PATCH/DELETE /api/v1/memory/[id]` | Session | Consent-gated adaptive food memory items |
| **Concierge Timeline** | `GET /api/v1/concierge/timeline` | Session | Recent agent & MCP audit timeline events |
| **Health** | `GET /api/health` | Public | Minimal readiness probe (`{ status, db, aiMode }`, no secrets) |
