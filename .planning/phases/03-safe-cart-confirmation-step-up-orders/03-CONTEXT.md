# Phase 3 Context: Safe Cart, Confirmation Gate, >₹2,000 Step-Up & Order Lifecycle

**Gathered:** 2026-12-23
**Status:** Ready for planning
**Requirements:** `SAFE-04`, `ORDR-01`, `ORDR-02`, `ORDR-03`, `ORDR-04`, `ORDR-05`, `ORDR-06`, `ORDR-07`

<domain>
## Phase Boundary

Deliver the deterministic server-side safe cart, integer-paise pricing breakdown, single-use hashed `confirmationId` (10-min TTL, cart snapshot hash + atomic invalidation), explicit high-value (>₹2,000 / `> 200000` paise) step-up confirmation gate, race-safe ACID order placement, order tracking/cancellation lifecycle, `/cart`, `/orders`, `/orders/[id]` UI, live `Add to cart` controls on `/restaurants/[slug]`, and header cart badge. Does NOT include AI concierge (Phase 4), differentiators (Phase 5), MCP server (Phase 6), or eval runner (Phase 7).
</domain>

<decisions>
## Implementation Decisions (Approved)

### 1. Additive `OrderConfirmation` Schema Change
- Add `invalidatedAt DateTime?`, `invalidationReason String?`, and `@@index([userId, usedAt, invalidatedAt])` to `OrderConfirmation` in `prisma/schema.prisma`.
- Purpose: Kills the **A → B → A** cart mutation revival vulnerability where editing cart back to an earlier state would match an old `cartSnapshotHash`.

### 2. Preview Invalidation Policy
- Generating a **new** `preview_order` atomically invalidates any prior unused, uninvalidated confirmations for that user (`invalidationReason: "superseded_by_new_preview"`), maintaining **at most 1 active confirmation per user**.
- Every cart mutation (`add`, `update`, `remove`, `clear`, restaurant switch) atomically invalidates active unused confirmations inside the same `prisma.$transaction`.

### 3. Cart Quantity Semantics
- `add_to_cart` / `POST /api/v1/cart/items` on a dish already in the cart **increments** its quantity (capped at `20`).
- `PATCH /api/v1/cart/items/[id]` **replaces** its quantity (`1..20`).
- Single-restaurant cart guard returns `409 RESTAURANT_CONFLICT` unless `replaceCartIfDifferentRestaurant: true`.
- Max `25` distinct items per cart; `notes` max `200` chars (trimmed plain text).

### 4. High-Value (`> ₹2,000` / `> 200000` paise) Step-Up Gate
- Triggered strictly when server-computed `totalPaise > 200_000` (`₹2,000.00` = `200_000` does **not** trigger; `200_001` **does** trigger).
- Require exact integer `acknowledgedTotalPaise === confirmation.totalPaise` AND `confirmed: true` on the explicit user-facing endpoint `POST /api/v1/orders/confirm-high-value`.
- **Security invariant:** Keep `confirm-high-value` strictly outside autonomous LLM/MCP tool execution in Phases 4 & 6.
- Bind high-value token expiry to parent `OrderConfirmation.expiresAt`; reject double-issuance (`409`) if `highValueTokenHash` is already set.

### 5. Demo Timeline Controls
- Keep `POST /api/v1/orders/[id]/advance-demo` strictly gated behind `getServerEnv().ENABLE_DEMO_CONTROLS === true` (returns `404` when disabled) and owner-scoped.

### Pricing Rules (Validated Against Schema & `ARCHITECTURE.md`)
- Uses existing DB columns `Restaurant.packagingFeePaise` and `Restaurant.deliveryFeePaise` — no invented extra fees.
- `taxPaise`: explicitly labeled **5% GST (simulated)** per `.planning/ARCHITECTURE.md` § 4.3, calculated strictly in integer paise via `Math.round((subtotalPaise * 500) / 10_000)`.
- `totalPaise = subtotalPaise + taxPaise + packagingFeePaise + deliveryFeePaise`.
- Every monetary calculation across services, API, and UI uses integer paise.

### Inherited Safety & Quality Rules
- Reuse `safety-policy.ts`, `auth-service.ts` (`assertOwnership`), `errors.ts`, `http/json.ts`, `csrf.ts`, and `formatInr`.
- Extract `recordAuditEvent()` from `auth-service.ts` into shared `src/server/services/audit-service.ts` accepting `channel: "web" | "concierge" | "mcp" | "eval"`.
- Re-check `restaurant.isOpen`, `dish.isAvailable`, and live `evaluateDishSafety()` inside `placeOrder` transaction (prevents policy drift and closed-restaurant ordering).
- Require `acknowledgeUnknownAllergens: true` for `needs_verification` dishes on both `add_to_cart` and `preview_order`.
- Atomic claim `updateMany` where `usedAt: null, invalidatedAt: null, expiresAt: { gt: now }` backed by `Order.confirmationIdRef @unique`.
</decisions>
