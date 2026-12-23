# Twiggy Genie

## What This Is

Twiggy Genie is an independent, AI-powered food ordering concierge built for the **India AI Open** competition. Rather than mimicking a Swiggy clone or a generic chatbot dashboard, it pairs an editorial, food-first discovery experience with a grounded, tool-calling AI concierge that understands dietary and allergen constraints, manages carts across six Indian cities, exposes an authenticated remote MCP server over Streamable HTTP, and executes orders only through explicit, server-enforced confirmation.

## Core Value

A user can safely discover, compare, assemble, preview, and confirm a meal order—via web UI, conversational concierge, or remote MCP client—with **zero** unconfirmed orders and **zero** silent violations of dietary (veg, Jain, eggetarian, non-veg) or allergen constraints.

## Business Context

- **Customer**: Indian urban diners across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune, plus India AI Open judges and external MCP client operators.
- **Revenue model**: Competition prototype (non-commercial, zero-paid-dependency local-first build).
- **Success metric**: Passing automated evaluation suite (≥25 intents), 100% deterministic dietary/allergen and confirmation-gate compliance, full MCP Streamable HTTP interoperability, and memorable editorial UI craft.
- **Strategy notes**: Detailed product analysis in [PRD.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/PRD.md).

## Existing Repository Inventory (Discovery Findings)

- **Application code**: None yet. This is a greenfield build inside a workspace pre-configured with agent tooling.
- **Project instruction files**: None (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `README.md`, `package.json` were absent at discovery time). `GEMINI.md` will be generated via GSD conventions during project initialization.
- **Git**: Initialized empty repository at workspace root during `/gsd-new-project`. `.gitignore` already protects `.agents/mcp_config.json`, `.agents/settings.json`, `.agents/.gsd-profile`, `.env`, and `.env.*` (keeping `!.env.example`).
- **Installed tooling (preserved untouched)**:
  - **GSD Core** (`.agents/gsd-core/`, `.agents/agents/`, `.agents/hooks/`, `.agents/scripts/`, and GSD `gsd-*` skills).
  - **Superpowers Plugin** (`.agents/plugins/superpowers/`, including `brainstorming`, `writing-plans`, `subagent-driven-development`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `verification-before-completion`, `browser-testing`, `using-git-worktrees`, `finishing-a-development-branch`).
  - **Specialist Skills** (`.agents/skills/`): `api-design-principles`, `api-security-best-practices`, `database-architect`, `frontend-design`, `mcp-builder`, `nodejs-backend-patterns`, `react-patterns`.
- **Runtime detected**: Node.js `v26.13.1`, npm `11.20.0`, macOS (`zsh`).

## Requirements

### Validated

(None yet — ship to validate.)

### Active

- [ ] Multi-city restaurant discovery and search across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune
- [ ] Restaurant detail pages and structured menu exploration with rich dish metadata
- [ ] Intelligent, explainable dish recommendations respecting preferences and context
- [ ] Strict dietary filtering and enforcement: `veg`, `jain`, `eggetarian`, `non_veg`
- [ ] Allergen-aware filtering, disclosure, and hard server-side exclusion/warnings
- [ ] Budget-aware food discovery and meal total awareness (INR)
- [ ] Conversational AI food concierge (non-generic UI) supporting discovery, recommendations, and cart actions
- [ ] Persistent cart management (add, update quantity, remove, restaurant-conflict guard)
- [ ] Order preview with itemized breakdown and issuance of short-lived, single-use confirmation ID
- [ ] Explicit order placement requiring valid, unexpired confirmation ID, plus additional step-up confirmation above ₹2,000
- [ ] Order tracking (simulated lifecycle timeline) and cancellation with state-transition validation
- [ ] Authenticated remote MCP server using Streamable HTTP exposing all 8 required tools
- [ ] Evaluation API and ≥25 structured evaluation intents covering discovery, constraints, ordering, MCP, and adversarial/safety cases
- [ ] Prompt injection protection and deterministic dietary/allergen constraint enforcement in tool/service layer
- [ ] Distinctive, editorial, multi-page, scrollable, responsive, accessible, motion-refined web experience

### Out of Scope

- Live Swiggy/Zomato scraping or unauthorized third-party restaurant APIs — violates independent product vision and terms of service
- Real payment gateway processing (Razorpay/Stripe/UPI live charges) — competition build; simulated checkout only, zero paid/PCI overhead
- Real courier dispatch / live GPS socket telemetry — simulated deterministic order-status progression instead
- Paid SaaS dependencies (paid UI kits, paid LLM tiers required to boot, managed Redis/Postgres, paid stock photo subscriptions) — must run locally and free
- Native iOS/Android apps — responsive mobile-first web covers competition requirements
- Multi-vendor simultaneous split-cart checkout in v1 — complicates preview, confirmation, and cancellation semantics; single-restaurant cart with clear conflict handling in v1

## Context

- **Product Positioning**: Independent AI food concierge — NOT a Swiggy clone and NOT a generic chatbot dashboard.
- **Competition Context**: India AI Open — judges evaluate both AI/MCP/safety rigor (remote MCP, prompt injection defense, deterministic constraint checks, ≥25 eval intents) and product polish (typography, imagery, motion, clarity).
- **Local-First Reality**: Gemini API key may be absent in judge/reviewer local environments. Architecture must support Gemini API when `GEMINI_API_KEY` is configured and a clearly labeled deterministic local intent/tool orchestrator fallback so every mandatory flow and evaluation test remains runnable offline.
- **Environment Compatibility Note**: Local machine runs Node.js `v26.13.1`. Next.js, Prisma, and SQLite driver compatibility with Node 26 must be verified before Phase 1 package installation (or pinned with `.nvmrc` to Node 22 LTS if native binaries fail).
- **Dataset Policy**: No real or synthetic restaurant/menu/user rows are invented in this planning phase. Dataset schema, provenance rules, and verification requirements are documented; actual curated seed content will be authored/supplied in a dedicated implementation phase.

## Constraints

- **Tech stack**: Next.js (App Router), TypeScript, Node.js, SQLite + Prisma, Official MCP TypeScript SDK (`@modelcontextprotocol/sdk`), Gemini API (`@google/genai`), Tailwind CSS — aligns with project direction and local-first operation.
- **Budget**: ₹0 / free and locally runnable only — no mandatory paid APIs, SaaS databases, or paid component licenses.
- **Security**: Server-side deterministic enforcement for auth, ownership, confirmation IDs, >₹2,000 step-up confirmation, dietary/allergen safety, and prompt-injection containment.
- **Honesty & Verification**: Never claim implementation, passing tests, or dataset authenticity without executable evidence.
- **Design**: No copying paid templates/effects blindly; evaluate MotionSites AI, React Bits, 21st.dev, and Web Effects for license, compatibility, perf, and a11y before any integration.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Single modular Next.js App Router codebase with shared domain service layer | Keeps REST routes, Server Components, `/api/mcp`, `/api/eval/*`, and AI concierge enforcing identical business/safety rules with zero duplicated logic | — Pending |
| SQLite + Prisma for v1 persistence | Zero-cost, zero-infra, locally runnable relational DB with migrations, FKs, and atomic transactions for cart/confirmation/order consistency | — Pending |
| Stateless Streamable HTTP MCP transport (`sessionIdGenerator: undefined`, `enableJsonResponse: true`) | Recommended by `mcp-builder` and official MCP TypeScript SDK for clean horizontal scaling, simple debugging, and compatibility with remote MCP clients; state lives in SQLite, not process memory | — Pending |
| Deterministic server-side safety engine (never rely on LLM prompts alone) | Ensures dietary (`veg`/`jain`/`eggetarian`/`non_veg`), allergen exclusions, confirmation IDs, and >₹2,000 step-up checks hold even under prompt injection | — Pending |
| Dual-mode AI orchestrator (Gemini API + labeled local fallback) | Uses Gemini when key is present; stays 100% locally runnable and evaluable without paid keys or network failures | — Pending |
| Editorial "Modern Indian Culinary Concierge" visual identity | Differentiates sharply from orange food-delivery clones and dark neon chatbot UIs; strong typography, photography, warm stone/saffron/forest palette | — Pending |
| Vertical MVP phase structure | Delivers working, verifiable end-to-end slices early so competition readiness exists at every milestone | — Pending |
| Reject MotionSites AI & 21st.dev paid tiers; favor MIT-licensed/custom primitives and selective React Bits (MIT+Commons) | Respects zero-paid-dependency constraint and avoids copy-paste bloat | — Pending |

## Documentation Index

- [PRD.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/PRD.md) — Product Requirements Document, core user journeys, P0/P1/P2 & differentiator evaluation
- [DESIGN_SYSTEM.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/DESIGN_SYSTEM.md) — Sitemap, page responsibilities, visual identity, motion/a11y rules, inspiration resource evaluation
- [ARCHITECTURE.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/ARCHITECTURE.md) — System architecture, stack evaluation, Prisma/SQLite schema, MCP tool contracts, REST/Eval API design
- [SECURITY.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/SECURITY.md) — Threat model, prompt injection defense, dietary/allergen guardrails, confirmation protocol, API security
- [TESTING_EVAL.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/TESTING_EVAL.md) — Test pyramid, MCP verification, Evaluation API, ≥25 eval intent blueprint
- [REQUIREMENTS.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/REQUIREMENTS.md) — Checkable v1/v2 requirements and phase traceability
- [ROADMAP.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/ROADMAP.md) — Phased MVP implementation roadmap
- [STATE.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/STATE.md) — Living project state and unresolved questions

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-23 after initialization*
