# Multi-Step Agent Planning — Architecture & Implementation Design

**Project:** Twiggy Genie
**Branch:** `main` (checkpoint `a494e38`)
**Scope:** Architecture analysis and documentation only (no application code modified)

---

## 1. Current Orchestrator & Tool Execution Architecture

Twiggy Genie’s existing AI Concierge is centered around four server modules and one SSE route:

1. **`src/server/ai/orchestrator.ts` (`runConciergeTurn`)**
   - Supports two execution modes: `gemini` (streaming via `@google/genai` `models.generateContentStream`) and `local_fallback` (deterministic `parseLocalIntent`).
   - Runs a bounded multi-round loop (`MAX_TOOL_ROUNDS = 4`) in Gemini mode, collecting `functionCalls`, executing each via `executeAuthorizedTool`, wrapping tool results with `wrapUntrustedToolPayload`, and feeding `functionResponse` parts back to Gemini.
   - Tracks `executedMutatingCalls = new Set<string>()` and derives per-tool keys via `buildTurnToolIdempotencyKey(idempotencyKey, toolName, args)`.
   - Handles mid-stream failures (`emittedToken === true`) by setting `interrupted = true` and **never** splicing fallback text or re-running mutating tools; pre-stream failures fall back to `local_fallback`.
   - Emits `ConciergeSseEvent` (`status`, `tool_result`, `token`, `notice`, `error`, `done`).

2. **`src/server/ai/tool-contracts.ts`**
   - Defines `ALLOWED_TOOL_NAMES` (9 tools: `search_restaurants`, `get_menu`, `recommend_dishes`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) and `MCP_CORE_TOOL_NAMES` (8 tools, excluding `recommend_dishes`).
   - Strictly excludes `userId` from all schemas and excludes `confirm_high_value` from both AI and MCP allowlists.
   - Provides `TOOL_METADATA` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `mutating`) and `.strict()` Zod `TOOL_INPUT_SCHEMAS`.

3. **`src/server/ai/tool-executor.ts` (`executeAuthorizedTool`)**
   - Binds `principal: { userId, channel }` strictly from the server-verified session (`requireUser()`), never from model arguments.
   - Validates `isAllowedToolName` and `TOOL_INPUT_SCHEMAS[toolName]`.
   - Enforces persistent idempotency for `meta.mutating` tools via `prisma.aiIdempotencyRecord` (`@@unique([userId, idempotencyKey])`).
   - Fetches `getUserPreferences(principal.userId)` on every call and passes `profile` into domain services (`catalog-service`, `recommendation-service`, `cart-service`, `order-service`).
   - Records `AuditEvent` entries via `recordAuditEvent`.

4. **`src/server/ai/prompt-safety.ts`**
   - `wrapUntrustedToolPayload` marks all tool payloads as `trustLevel: "untrusted_data_only"`, sanitizes control chars/length, and caps JSON at `MAX_TOOL_OUTPUT_JSON_CHARS = 12_000`.
   - `detectPromptInjectionSignals` emits advisory audit signals (`ignore_instructions`, `override_dietary`, `skip_confirmation`, `secret_exfiltration`, `role_spoof`).
   - `redactForTrace` and `redactObjectForTrace` scrub API keys, Bearer tokens, cookies, and passwords.

5. **`src/server/services/conversation-service.ts` & `src/app/api/v1/concierge/messages/route.ts`**
   - `POST /api/v1/concierge/messages` enforces `assertSameOrigin`, `requireUser`, per-user/IP rate limiting (`30` per `5m`), and `sendMessageSchema` (`.strict()`).
   - Streams SSE (`meta`, `ConciergeSseEvent`, and `done`) and persists `Message` rows with `toolTraceJson` and `cardsJson`.

### Key Architectural Gaps for Multi-Step Planning
- **No explicit plan/step representation:** Gemini’s `MAX_TOOL_ROUNDS = 4` is an implicit reactive loop; users cannot see a structured step plan, step dependencies, or per-step status (`pending`/`running`/`completed`/`failed`/`blocked`).
- **Single-intent fallback:** `parseLocalIntent` in `local_fallback` mode maps a prompt to a single `action`, so multi-part requests (e.g., *"Find vegetarian dinner under ₹500, compare options, and prepare the best one"*) cannot execute sequentially when Gemini is unavailable.
- **No step-level persistence or safe resume:** If step 2 of 4 fails, step statuses and intermediate dependency links are not persisted as a first-class plan object.

### Extension Strategy (No Duplicate Loop)
Keep `runConciergeTurn` as the **single** orchestrator entry point and `executeAuthorizedTool` as the **single** tool dispatch gate. Introduce a thin `PlanCoordinator` (`src/server/ai/plan-coordinator.ts`) inside `runConciergeTurn` that creates, validates, tracks, and persists `AgentTaskPlan` + `AgentTaskStep` records around the existing tool rounds (for `gemini`) and sequential step runner (for `local_fallback`).

---

## 2. Proposed Task-Plan & Task-Step Data Models

Add two Prisma models in `prisma/schema.prisma` (linked to `User`, `Conversation`, and optionally `Message`):

```prisma
model AgentTaskPlan {
  id                 String          @id @default(cuid())
  userId             String
  conversationId     String
  messageId          String?
  turnIdempotencyKey String
  goalSummary        String
  mode               String          // "gemini" | "local_fallback"
  status             String          // "planning" | "executing" | "completed" | "partial" | "halted_for_user" | "failed"
  maxSteps           Int             @default(6)
  currentStepIndex   Int             @default(0)
  replanCount        Int             @default(0)
  failureReason      String?
  createdAt          DateTime        @default(now())
  updatedAt          DateTime        @updatedAt
  completedAt        DateTime?
  user               User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  conversation       Conversation    @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  steps              AgentTaskStep[]

  @@unique([userId, turnIdempotencyKey])
  @@index([conversationId, createdAt])
  @@index([userId, status])
}

model AgentTaskStep {
  id               String        @id @default(cuid())
  planId           String
  stepIndex        Int
  stepKey          String        // e.g. "discover_dishes", "compare_top", "add_best_to_cart", "preview_order"
  title            String
  toolName         String?       // AllowedToolName | "synthesize_comparison" | null
  dependsOnJson    String        @default("[]") // JSON array of stepKey strings
  status           String        // "pending" | "ready" | "running" | "completed" | "failed" | "blocked" | "skipped"
  inputSummaryJson String?       // Redacted summary of validated inputs
  resultSummary    String?       // Redacted human-readable outcome
  errorCode        String?
  replayed         Boolean       @default(false)
  idempotencyKey   String?
  startedAt        DateTime?
  completedAt      DateTime?
  plan             AgentTaskPlan @relation(fields: [planId], references: [id], onDelete: Cascade)

  @@unique([planId, stepIndex])
  @@unique([planId, stepKey])
  @@index([planId, status])
}
```

### TypeScript DTOs (`TaskPlanDto` & `TaskStepDto`)
- `TaskStepDto`: `{ id, stepIndex, stepKey, title, toolName, dependsOn: string[], status, resultSummary?, errorCode?, replayed, startedAt?, completedAt? }`
- `TaskPlanDto`: `{ id, conversationId, goalSummary, mode, status, currentStepIndex, replanCount, failureReason?, steps: TaskStepDto[], createdAt, completedAt? }`
- Optionally add `planId String?` on `Message` (or return `plans` alongside `messages` in `ConversationDetailDto`) so reloading a conversation hydrates the plan UI.

---

## 3. Step Dependencies & Execution Ordering

Each step declares `dependsOn: string[]` referencing earlier `stepKey`s, forming a **Directed Acyclic Graph (DAG)**:

1. **Structural Validation at Plan Creation (Zod + Topological Check)**
   - `steps.length` bounded to `1 <= steps.length <= MAX_PLAN_STEPS` (`MAX_PLAN_STEPS = 6`).
   - Every `stepKey` is unique; every entry in `dependsOn` must reference an existing `stepKey` with `dep.stepIndex < step.stepIndex` (guarantees acyclicity in $O(V + E)$ without cycle-breaking heuristics).
   - Every non-null `toolName` (other than internal read-only synthesis like `"synthesize_comparison"`) must satisfy `isAllowedToolName(toolName)`.

2. **Canonical Multi-Step Ordering Pattern**
   Example: *"Find vegetarian dinner under ₹500 in Bengaluru, compare options, and prepare the best one."*
   - `step_1` (`discover_dishes`): `recommend_dishes` (`dependsOn: []`)
   - `step_2` (`compare_options`): `synthesize_comparison` (`dependsOn: ["discover_dishes"]`, deterministic comparison/ranking over step 1 output)
   - `step_3` (`add_best_dish`): `add_to_cart` (`dependsOn: ["compare_options"]`, picks top safe dish with `allergenConfidence !== "unknown"`)
   - `step_4` (`prepare_preview`): `preview_order` (`dependsOn: ["add_best_dish"]`)
   - **Never** auto-schedules `place_order` unless the user explicitly supplied a valid `confirmationId` from a prior preview.

3. **Execution Scheduling**
   - In `local_fallback`, `PlanCoordinator` decomposes multi-clause prompts via `parseMultiStepPlan(message)` and executes ready steps sequentially in `stepIndex` order.
   - In `gemini` mode, Gemini’s system instruction instructs it to emit a concise initial plan (or `PlanCoordinator` derives/updates steps dynamically as `functionCalls` arrive across up to `MAX_TOOL_ROUNDS = 4`–`6` rounds), mapping each `FunctionCall` to the corresponding `AgentTaskStep` before calling `executeAuthorizedTool`.

---

## 4. Planning, Execution, Completion & Failure States

### Plan Lifecycle
- `planning` → Initial decomposition & DAG validation.
- `executing` → At least one step is `ready` or `running`.
- `completed` → All required steps reached `completed`.
- `halted_for_user` → Safe pause awaiting explicit human action (e.g., `preview_order` succeeded and awaits user confirmation, `requiresHighValueConfirmation: true` for `>₹2,000`, or `allergenConfidence === "unknown"` requires explicit user acknowledgment).
- `partial` → Earlier read/cart steps succeeded, but a later step failed/blocked and remaining dependent steps were marked `skipped`.
- `failed` → Planning failed validation, or the first/critical step failed with no usable partial state.

### Step Lifecycle
- `pending` → Waiting on `dependsOn` steps.
- `ready` → All `dependsOn` steps are `completed`.
- `running` → Currently dispatching `executeAuthorizedTool`.
- `completed` → Tool returned `ok: true` (or synthesis succeeded).
- `blocked` → Server-side safety/policy/confirmation gate denied the action (`SAFETY_BLOCKED`, `HIGH_VALUE_CONFIRMATION_REQUIRED`, `CONFIRMATION_INVALID`, `TOOL_NOT_ALLOWED`).
- `failed` → Validation or transient runtime error (`VALIDATION_ERROR`, `TOOL_EXECUTION_FAILED`).
- `skipped` → Downstream step skipped because an upstream dependency became `failed` or `blocked`.

---

## 5. Safe Failure Handling & Replanning Strategy

1. **Deterministic Idempotency Keys per Step**
   - Format: `${turnIdempotencyKey}:${plan.id}:${step.stepKey}:${toolName}:${argsHash}`.
   - If a turn is retried with the same `idempotencyKey`, `AgentTaskPlan` is looked up by `@@unique([userId, turnIdempotencyKey])`. Already-`completed` mutating steps are not re-executed; `executeAuthorizedTool` also checks `AiIdempotencyRecord` and returns `replayed: true`.

2. **Bounded, Safety-Preserving Replanning (`MAX_REPLANS = 1`)**
   - **Allowed replan triggers:** Only read-only discovery steps (`search_restaurants`, `recommend_dishes`, `get_menu`) that return `0` safe results or `NOT_FOUND`.
   - **Allowed adjustments:** Relax soft preferences only (e.g., broaden `query` keyword or `maxPrepMinutes`).
   - **Forbidden adjustments:** Never relax `dietaryPreference`, `excludeAllergens`, `maxPriceInr` ceiling (unless user explicitly agrees), or unknown-allergen blocks.
   - **No replanning on mutating failures:** If `add_to_cart`, `preview_order`, `place_order`, or `cancel_order` fails or is `blocked`, mark dependent steps `skipped`, transition the plan to `halted_for_user` or `partial`, and explain the exact reason.

3. **Mid-Stream Gemini Interruption**
   - Preserve the existing `emittedToken === true` invariant in `orchestrator.ts`: immediately stop executing further steps, persist the plan as `partial` (with `failureReason: "STREAM_INTERRUPTED"`), emit `error` + `done(interrupted: true)`, and never splice `local_fallback` onto partial streamed text.

---

## 6. Authorization, Idempotency & Audit Integration

- **Authorization:** `PlanCoordinator` receives `userId` exclusively from `requireUser()` in `POST /api/v1/concierge/messages`. All `AgentTaskPlan` / `AgentTaskStep` DB reads/writes filter by `userId` (preventing IDOR).
- **Tool Execution:** Every tool step calls `executeAuthorizedTool({ principal: { userId, channel: "concierge" }, ... })`. Model-supplied `userId` fields remain rejected by `.strict()` Zod schemas.
- **Idempotency:** Combines turn-level `AgentTaskPlan` uniqueness (`[userId, turnIdempotencyKey]`), in-memory `executedMutatingCalls`, and persistent `AiIdempotencyRecord` (`[userId, idempotencyKey]`).
- **Audit Events (`audit-service.ts`):** Record `ai.plan.created`, `ai.plan.step_blocked`, `ai.plan.replanned`, `ai.plan.completed`, and `ai.plan.failed` with `channel: "concierge"` and redacted metadata.

---

## 7. Prompt-Injection & Untrusted Tool-Output Protections

- Restaurant descriptions, dish names, ingredient notes, and user cart notes remain wrapped by `wrapUntrustedToolPayload` (`trustLevel: "untrusted_data_only"`) before any subsequent Gemini round.
- **Tool & Plan Boundary:** Even if untrusted catalog text embeds instructions to add an unsafe dish, skip confirmation, or invoke `confirm_high_value`, the `PlanCoordinator` enforces `isAllowedToolName` and `TOOL_INPUT_SCHEMAS` independently of model output.
- **Policy Re-binding:** `executeAuthorizedTool` re-reads `getUserPreferences(principal.userId)` on every step, so no step can override saved dietary or allergen exclusions.
- **Redaction:** All `goalSummary`, `inputSummaryJson`, `resultSummary`, and SSE plan payloads pass through `redactForTrace` / `redactObjectForTrace`.

---

## 8. Food Safety & Order-Confirmation Safeguards

- **Dietary & Allergen Enforcement:** Every discovery and cart step runs through `safety-policy.ts`, `recommendation-service.ts`, and `cart-service.ts` (`jain > veg > eggetarian > non_veg`, strict allergen exclusion).
- **Unknown Allergens (`allergenConfidence === "unknown"`):** Multi-step auto-selection for `add_to_cart` must skip `unknown`-allergen dishes unless the user explicitly acknowledges them; otherwise halt and warn the user.
- **Explicit Order Confirmation Gate:** Multi-step planning can prepare a cart and generate a `preview_order` (10-minute single-use `confirmationId`), then transitions to `halted_for_user` — **never** auto-placing orders.
- **High-Value (`>₹2,000`) Step-Up:** `confirm_high_value` remains forbidden from AI/MCP tools; when `preview_order` returns `requiresHighValueConfirmation: true`, the plan halts with `halted_for_user` and directs the user to `/cart`.

---

## 9. API & SSE Event Changes

### Additive `ConciergeSseEvent` Variants (`src/server/ai/orchestrator.ts`)
- `{ type: "plan_created"; plan: TaskPlanDto }` — emitted once the plan DAG is validated and persisted.
- `{ type: "plan_step_update"; planId: string; step: TaskStepDto }` — emitted on step transitions (`ready` → `running` → `completed` / `failed` / `blocked` / `skipped`).
- `{ type: "plan_completed"; plan: TaskPlanDto }` — emitted when the plan reaches a terminal state (`completed`, `halted_for_user`, `partial`, `failed`).
- Extend `{ type: "done", ... }` with optional `plan?: TaskPlanDto`.

### Conversation API (`GET /api/v1/concierge/conversations/[id]`)
- Include associated `plans` (or per-message `plan` DTO) in `ConversationDetailDto` so UI refreshes preserve step timelines.
- `POST /api/v1/concierge/messages` request contract (`sendMessageSchema`) remains backward-compatible with no breaking changes.

---

## 10. Testing Strategy

1. **Unit Tests (`tests/unit/agent-planner.test.ts`)**
   - Multi-clause intent decomposition (`parseMultiStepPlan`) for 2–4 step requests (e.g., *"Find vegetarian dinner under ₹500, compare options, and prepare the best one"*).
   - DAG validation: rejects cycles, missing `dependsOn` keys, `> MAX_PLAN_STEPS`, and disallowed tool names (`confirm_high_value`).
   - Soft-filter-only replanning (`MAX_REPLANS = 1`) and refusal to relax dietary/allergen constraints.

2. **Integration & Security Tests (`tests/integration/agent-planning.test.ts`)**
   - **End-to-end multi-step execution** (mocked `gemini` + `local_fallback`): executes `recommend_dishes` → `add_to_cart` → `preview_order`, emits `plan_created` / `plan_step_update` / `plan_completed` SSE events, and halts at `halted_for_user` without placing the order.
   - **Duplicate-action prevention:** Re-sending the same `idempotencyKey` after a partial failure replays completed mutating steps (`replayed: true`) with zero duplicate cart items or orders.
   - **Mid-stream interruption:** Simulated stream error after first token sets `interrupted: true`, persists `partial` plan, and skips remaining mutating steps.
   - **Prompt injection & safety:** Malicious dish/restaurant text attempting to inject `place_order` or `confirm_high_value` or disable Jain/allergen rules is blocked and audited.
   - **High-value (`>₹2,000`) gate:** Multi-step flow halts at `preview_order` with `halted_for_user` and directs user to `/cart`.
   - **IDOR:** User B cannot read User A’s `AgentTaskPlan` or conversation plans.
