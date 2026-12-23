# Project State: Twiggy Genie

## Project Reference

See: [.planning/PROJECT.md](file:///Users/praveensirvi/Desktop/Twiggy-Genie/.planning/PROJECT.md) (updated 2026-12-23)

**Core value:** A user can safely discover, compare, assemble, preview, and confirm a meal order—via web UI, conversational concierge, or remote MCP client—with zero unconfirmed orders and zero silent violations of dietary or allergen constraints.
**Current focus:** Product Discovery & Architecture Complete — Ready for Phase 1 discussion/planning.

## Current Position

- **Phase:** 0 of 8 complete (Phase 1 planned: 4 plans across 3 waves; **no application code written yet**)
- **Next Phase:** Phase 1 — Foundation, Auth & Database Baseline
- **Status:** Phase 1 plans ready (`01-01` through `01-04`) — Ready for `/gsd-execute-phase 1`
- **Progress:** 0% implementation | Phase 1 discussion & planning complete

## Planning Artifacts Created

| Deliverable | File |
|-------------|------|
| Project Context & Decisions | `.planning/PROJECT.md` |
| GSD Config | `.planning/config.json` |
| PRD, Core Journeys, P0/P1/P2 & Differentiators | `.planning/PRD.md` |
| Sitemap, Visual Identity & Resource Evaluation | `.planning/DESIGN_SYSTEM.md` |
| Tech Architecture, Schema, MCP & API Design | `.planning/ARCHITECTURE.md` |
| Security Requirements & Threat Model | `.planning/SECURITY.md` |
| Testing & Evaluation Strategy (30-intent blueprint) | `.planning/TESTING_EVAL.md` |
| v1/v2 Requirements & Traceability (43 REQ-IDs) | `.planning/REQUIREMENTS.md` |
| Phased MVP Roadmap (8 phases) | `.planning/ROADMAP.md` |
| Living State | `.planning/STATE.md` |

## Open Questions & Risks to Resolve Before / During Early Phases

1. **Node.js `v26.13.1` compatibility**: Verify Next.js, Prisma SQLite engine, and native addons on Node 26 before locking Phase 1 packages (fallback: `.nvmrc` to Node 22 LTS).
2. **Seed dataset source & provenance**: Confirm whether curated restaurant/menu records will be authored for the competition or imported from an open/licensed dataset (zero fabricated rows currently).
3. **MCP tool surface**: Confirm keeping **strictly** the 8 required MCP tools (current plan) vs adding optional helpers (`update_cart_item`, `remove_from_cart`, `compare_dishes`, `optimize_budget`).
4. **High-value (>₹2,000) step-up UX for headless MCP clients**: Confirm dual support (out-of-band web approval URL + explicit second-step `highValueConfirmationToken` acknowledgment).
5. **Demo account policy**: Decide whether seed includes a labeled non-privileged demo user for judges.
6. **Gemini model ID**: Confirm free-tier `GEMINI_MODEL` default when `GEMINI_API_KEY` is provided.
7. **Imagery source**: Decide between local downloaded free-license photography (tracked in `public/images/ATTRIBUTION.md`) vs generated custom food imagery.

## Accumulated Decisions

- See `Key Decisions` table in `.planning/PROJECT.md`.

---
*Last updated: 2026-12-23 after initialization*
