---
phase: 01-foundation-auth-database-baseline
plan: 02
subsystem: database
tags: [prisma-6, sqlite, scrypt, crypto, healthcheck, seed, vitest]

requires:
  - phase: 01-01
    provides: "Next.js 15 + TypeScript + Prisma 6 + Vitest workspace, src/server/env.ts, src/server/errors.ts"
provides:
  - "Full 19-model baseline Prisma/SQLite schema matching ARCHITECTURE.md"
  - "Initial reproducible SQLite migration (20261223070634_init_baseline)"
  - "Global-safe PrismaClient singleton with minimal logging (src/server/db.ts)"
  - "Zero-native-addon crypto.scrypt + crypto.timingSafeEqual passphrase module (src/server/auth/password.ts)"
  - "Idempotent env-gated non-privileged demo user seed script (prisma/seed.ts)"
  - "Minimal public readiness endpoint GET /api/health returning { status, db, aiMode }"
  - "Unit tests for password hashing and integration tests for migration, constraints, seed, and /api/health"
affects:
  - 01-04
  - 01-05
  - phase-2
  - phase-3
  - phase-4
  - phase-5
  - phase-6
  - phase-7

actuals:
  tasks: 3
  commits: 0 # deferred to orchestrator per parallel Wave 2 instructions

tech-stack:
  added: []
  patterns:
    - "Prisma 6 SQLite schema with integer paise money columns, String enums enforced by Zod, and normalized join tables (UserAllergenExclusion, DishAllergen)"
    - "crypto.scrypt (N=16384, r=8, p=1, 16-byte random salt, 64-byte key) + crypto.timingSafeEqual verification with strict format & cost-bound validation"
    - "Env-gated demo seed via process.loadEnvFile() with zero hardcoded passwords"
    - "Readiness probe via SELECT 1 returning only { status, db, aiMode }"

key-files:
  created:
    - prisma/schema.prisma
    - prisma/migrations/20261223070634_init_baseline/migration.sql
    - prisma/migrations/migration_lock.toml
    - prisma/seed.ts
    - src/server/db.ts
    - src/server/auth/password.ts
    - src/app/api/health/route.ts
    - tests/unit/password.test.ts
    - tests/integration/db-seed-health.test.ts
  modified: []

key-decisions:
  - "Confirmed Prisma 6.19.3 generate, validate, migrate dev, and migrate deploy succeed cleanly on local Node.js v26.13.1 — no .nvmrc needed and no allowScripts intervention required."
  - "Exported seedDemoUser(prisma, rawEnv) from prisma/seed.ts alongside direct CLI execution so integration tests exercise the exact production seeding logic without subprocess env leakage."
  - "Enforced strict regex + safe integer power-of-2 bounds on scrypt cost parameters in verifyPassword() to reject tampered hashes and prevent CPU/memory DoS."
  - "Local untracked .env created from .env.example (verified gitignored along with prisma/dev.db)."

patterns-established:
  - "All database access goes through the global-safe prisma singleton in src/server/db.ts (logs errors only in production, never query params)."
  - "Password hashes use scrypt$16384$8$1$<saltHex>$<hashHex> format shared between seed and auth routes."

requirements-completed:
  - AUTH-01
  - AUTH-05

coverage:
  - id: D1
    description: "All 19 baseline Prisma/SQLite models migrated cleanly with foreign keys, unique constraints, and indexes"
    requirement: AUTH-05
    verification:
      - kind: other
        ref: "npx prisma validate && grep -c '^model ' prisma/schema.prisma && npx prisma migrate status"
        status: pass
      - kind: integration
        ref: "tests/integration/db-seed-health.test.ts (temp SQLite migrate deploy + 19 tables + unique constraints)"
        status: pass
    human_judgment: false
  - id: D2
    description: "crypto.scrypt + timingSafeEqual password hashing with random 16-byte salt and strict malformed hash rejection"
    requirement: AUTH-01
    verification:
      - kind: unit
        ref: "tests/unit/password.test.ts (6/6 passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Idempotent env-gated demo user seed (no hardcoded passwords) and GET /api/health readiness endpoint"
    requirement: AUTH-01
    verification:
      - kind: integration
        ref: "tests/integration/db-seed-health.test.ts (5/5 passed) + npm run db:seed"
        status: pass
    human_judgment: false

duration: ~5min
completed: 2026-12-23
status: complete
---

# Phase 1 Plan 02: Database Schema, Scrypt Crypto, Demo Seed & Health API Summary

**Authored and migrated the full 19-model Prisma 6 / SQLite baseline schema on Node.js v26.13.1, implemented zero-native-addon `crypto.scrypt` + `timingSafeEqual` passphrase hashing, added an env-gated non-privileged demo seed script, and shipped `GET /api/health` with passing unit and integration tests.**

## Performance

- **Duration:** ~5 min
- **Tasks:** 3/3 completed
- **Files created:** 9 (plus `01-02-SUMMARY.md`; plus local untracked `.env` and `prisma/dev.db`, both gitignored)
- **Files modified:** 0
- **Commits:** Deferred to orchestrator (parallel Wave 2 execution with Plan 01-03)

## Prisma 6 Behavior on Node.js v26.13.1

- `npx prisma validate`: Valid (`prisma 6.19.3`).
- `npx prisma generate`: Succeeded in 49ms (`./node_modules/@prisma/client`).
- `npx prisma migrate dev --name init_baseline`: Created `prisma/dev.db`, applied `20261223070634_init_baseline`, and regenerated client in 51ms.
- `npx prisma migrate status`: `1 migration found in prisma/migrations — Database schema is up to date!`
- npm 11 `allowScripts` warning from `01-01` did **not** block any Prisma or Vitest command. No `.nvmrc` fallback needed.
- Note: Prisma printed a minor CLI notice that v8.0.1 is available as a major update; deliberately stayed on pinned `prisma@^6` (`6.19.3`) per plan.

## Verification Results

All required checks exited with code `0`:

- `npx prisma validate`: **Passed** (`The schema at prisma/schema.prisma is valid`)
- `grep -c '^model ' prisma/schema.prisma`: **`19`**
- `npx prisma migrate status`: **Passed** (`1 migration found`, `Database schema is up to date!`)
- `npm run db:seed`: **Passed** (skipped cleanly with message because `DEMO_USER_PASSWORD` is empty in local `.env`)
- `npm test -- tests/unit/password.test.ts tests/integration/db-seed-health.test.ts`: **2 test files passed, 11/11 tests passed**
  - `tests/unit/password.test.ts`: 6/6 passed
  - `tests/integration/db-seed-health.test.ts`: 5/5 passed
- `npm run typecheck`: **0 errors**
- `git check-ignore -v .env prisma/dev.db`: Confirmed ignored (`.gitignore:4:.env`, `.gitignore:17:prisma/*.db`)

## Files Created

- `prisma/schema.prisma` — All 19 relational models from `.planning/ARCHITECTURE.md` (`User`, `UserAllergenExclusion`, `Session`, `McpApiToken`, `Restaurant`, `Dish`, `DishAllergen`, `Cart`, `CartItem`, `OrderConfirmation`, `Order`, `OrderItem`, `OrderStatusEvent`, `Conversation`, `Message`, `EvalCase`, `EvalRun`, `EvalResult`, `AuditEvent`) with integer paise money fields, hashed secret columns, foreign keys, cascades, unique constraints, and indexes.
- `prisma/migrations/20261223070634_init_baseline/migration.sql` — Reproducible initial SQLite migration.
- `prisma/migrations/migration_lock.toml` — Prisma migration lockfile (`provider = "sqlite"`).
- `src/server/db.ts` — Global-safe `PrismaClient` singleton for Next.js HMR with minimal logging (`["warn", "error"]` in dev, `["error"]` otherwise).
- `src/server/auth/password.ts` — `PASSPHRASE_MIN_LENGTH = 10`, `PASSPHRASE_MAX_LENGTH = 256`, `validatePassphrase()`, `hashPassword()`, and `verifyPassword()` using `node:crypto` `scrypt` + `timingSafeEqual` with strict format/hex/cost-bound checks.
- `prisma/seed.ts` — Idempotent CLI + exported `seedDemoUser()` using Node's `process.loadEnvFile()` (no `dotenv` package added). Skips cleanly when `DEMO_USER_EMAIL` is invalid or `DEMO_USER_PASSWORD` is missing/short. Upserts `isDemoUser: true` with `scrypt` hash and `dietaryPreference: "veg"`.
- `src/app/api/health/route.ts` — `force-dynamic` readiness endpoint running `SELECT 1` and returning `{ status, db, aiMode }` (`200` / `503`) with zero secret or path leakage.
- `tests/unit/password.test.ts` — 6 unit tests covering passphrase validation, format, salt uniqueness, ASCII/Unicode verification, malformed/corrupted/DoS-param rejection, and invalid hash input handling.
- `tests/integration/db-seed-health.test.ts` — 5 integration tests covering temp SQLite `prisma migrate deploy` (all 19 tables), unique constraints (`User.email`, `Order.confirmationIdRef`), seed skip behavior, idempotent seed upsert with scrypt verification, and `GET /api/health` response shape + secret non-leakage.

Also created locally (untracked, gitignored):
- `.env` — copied from `.env.example` (`GEMINI_API_KEY=""`, `DEMO_USER_PASSWORD=""`).
- `prisma/dev.db` — created by `prisma migrate dev --name init_baseline`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript `never` narrowing in integration test cleanup**
- **Found during:** Verification (`npm run typecheck`)
- **Issue:** In `tests/integration/db-seed-health.test.ts`, after `delete globalForPrisma.prisma;` TypeScript narrowed `globalForPrisma.prisma` to `undefined`/`never` across the dynamic `await import("@/app/api/health/route")`, causing `TS2339: Property '$disconnect' does not exist on type 'never'`.
- **Fix:** Added a local `clearGlobalPrisma()` helper reading `(globalThis as unknown as { prisma?: PrismaClient }).prisma` freshly before and after the dynamic import.
- **Files modified:** `tests/integration/db-seed-health.test.ts`
- **Commit:** Pending orchestrator commit

## Known Stubs
None.

## Threat Flags
None — all tables, password hashing, env gating, and health endpoint match `.planning/SECURITY.md`.

## Self-Check: PASSED
- All 9 created files and `01-02-SUMMARY.md` exist on disk.
- Zero files owned by Plan 01-03 (`package.json`, `src/app/layout.tsx`, `src/components/**`, placeholder pages) were modified.
- Zero hardcoded passwords or secrets; `.env` and `prisma/dev.db` verified gitignored.
- No `git commit` executed (deferred to orchestrator).

## Next Phase Readiness
- Ready for **01-04** (Auth services, sessions, CSRF checks, auth routes) and **01-05** (Auth UI & integration tests) once orchestrator commits Wave 2 (`01-02` and `01-03`).

---
*Phase: 01-foundation-auth-database-baseline*
*Completed: 2026-12-23*
