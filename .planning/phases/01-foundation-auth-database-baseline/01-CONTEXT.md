# Phase 1 Context: Foundation, Auth & Database Baseline

**Gathered:** 2026-12-23
**Status:** Ready for planning
**Requirements:** `AUTH-01`, `AUTH-02`, `AUTH-03`, `AUTH-05`

<domain>
## Phase Boundary

Bootstrap the zero-cost Next.js (App Router) + TypeScript + Tailwind CSS + SQLite + Prisma workspace, establish the editorial design tokens and global navigation shell, implement secure local authentication (register, sign in, sign out, owner-scoped authorization), and expose `/api/health`. Does NOT include catalog seeding, discovery UI, cart/order flows, AI concierge, MCP tools, or evaluation runner (those belong to Phases 2–7).
</domain>

<decisions>
## Implementation Decisions

### 1. Node.js Runtime Policy
- **Decision:** Attempt Phase 1 dependency installation and builds directly on the local **Node.js `v26.13.1`** runtime first.
- **Fallback:** Add `.nvmrc` pinning **Node 22 LTS** only if Next.js, Prisma SQLite engine, or another native addon fails cleanly on Node 26.
- **Crypto implication:** Prefer zero-native-addon `crypto.scrypt` + `crypto.timingSafeEqual` + SHA-256 for passphrase hashing and session tokens so Node 26 compatibility stays smooth.

### 2. Demo Convenience Account
- **Decision:** Seed a clearly labeled, non-privileged demo user account (`isDemoUser: true`) via the seed script using environment-configurable credentials (`DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` with safe local-dev-only guidance in `.env.example` / README).
- **Security constraint:** Never hardcode passwords in client-side source code, never render auto-login backdoors in production, and require normal session authentication.

### 3. Post-Auth Redirect & Onboarding Flow
- **Decision:**
  - After **sign-up** → redirect to `/preferences` (quick dietary/allergen safety onboarding) unless a validated internal `returnTo` path is provided.
  - After **sign-in** → redirect to `/discover` unless a validated internal `returnTo` path is provided.
- **Security constraint:** `returnTo` must pass strict internal-path validation (starts with single `/`, not `//`, no protocol/host) to prevent open redirects.

### 4. Prisma / SQLite Migration Scope
- **Decision:** Apply the **full baseline Prisma schema** in Phase 1 (as specified in `.planning/ARCHITECTURE.md`), including empty tables for later phases (`Restaurant`, `Dish`, `DishAllergen`, `Cart`, `CartItem`, `OrderConfirmation`, `Order`, `OrderItem`, `OrderStatusEvent`, `Conversation`, `Message`, `EvalCase`, `EvalRun`, `EvalResult`, `McpApiToken`, `AuditEvent`).
- **Rationale:** Avoids repeated migration churn across Phases 2–7 and locks foreign-key/unique invariants up front.

### Inherited Decisions (Locked in PROJECT.md / DESIGN_SYSTEM.md / SECURITY.md)
- Editorial light-first color tokens (`#FAF7F2` canvas, `#FFFFFF` card, `#1C1917` ink, `#1B4332` tamarind green, `#B45309` saffron).
- Fonts via `next/font/google`: `Fraunces` (display serif), `Plus Jakarta Sans` (body sans), `JetBrains Mono` (tabular/ledger mono).
- Sessions: `tg_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in prod), opaque 32-byte CSPRNG token stored strictly as SHA-256 hash in `Session.tokenHash`, 7-day TTL, revoked on logout.
- Strict Zod validation (`.strict()`), `Origin`/`Host` CSRF check on browser mutations, generic auth errors (no email enumeration), `/api/health` returning `{ status, db, aiMode }` with zero secrets.
</decisions>

<specifics>
## Specific Ideas & Notes
- Placeholder pages for upcoming routes (`/discover`, `/concierge`, `/orders`, `/developers`, `/preferences`) may show clean editorial "coming in Phase X" shells so navigation links work without 404s, while keeping Phase 1 scope focused on foundation + auth + global chrome.
- Keep `src/server/` cleanly separated: `db.ts`, `auth/`, `services/`, `env.ts`, `errors.ts`, `validation/`.
</specifics>

<deferred>
## Deferred Ideas
- Catalog data authoring & multi-city discovery UI → Phase 2
- Cart, order preview, confirmation ID & >₹2,000 step-up → Phase 3
- Conversational AI concierge & prompt safety → Phase 4
- Ingredient Intelligence, Dish Comparison, Budget Optimizer → Phase 5
- Remote MCP server & Bearer tokens UI → Phase 6
- Evaluation API & ≥25 eval intents → Phase 7
- Full editorial `/` landing polish, motion choreography & Playwright visual/a11y audit → Phase 8
</deferred>
