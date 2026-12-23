---
phase: 01-foundation-auth-database-baseline
plan: 01
subsystem: infra
tags: [nextjs, typescript, tailwind-v4, prisma-6, vitest, zod, security, design-tokens]

requires: []
provides:
  - "Bootstrapped Next.js 15 App Router + TypeScript strict + Tailwind CSS v4 + Prisma 6 + Vitest workspace on Node.js v26.13.1"
  - "Editorial light-first design tokens and reduced-motion baseline in src/app/globals.css"
  - "Baseline HTTP security headers and pragmatic CSP in next.config.ts"
  - "Placeholder-only .env.example template aligned with Zod server env loader"
  - "Server-only Zod env validator & getAiMode() helper (src/server/env.ts)"
  - "Structured API error envelope, AppError, requestId, and secret redaction (src/server/errors.ts)"
  - "Strict internal-path returnTo redirect sanitizer (src/lib/security/redirect.ts) and cn() helper (src/lib/utils.ts)"
affects:
  - 01-02
  - 01-03
  - 01-04
  - 01-05

actuals:
  tasks: 3
  commits: 1

tech-stack:
  added:
    - "next@15.5.31"
    - "react@19.3.1"
    - "react-dom@19.3.1"
    - "typescript@5.9.3"
    - "tailwindcss@4.3.5"
    - "@tailwindcss/postcss@4.3.5"
    - "prisma@6.19.3"
    - "@prisma/client@6.19.3"
    - "zod@3.25.76"
    - "lucide-react@0.511.0"
    - "clsx@2.1.1"
    - "tailwind-merge@3.7.3"
    - "vitest@3.2.7"
    - "tsx@4.23.16"
    - "eslint@9.39.5"
    - "eslint-config-next@15.5.31"
  patterns:
    - "Server env validation without echoing secret values (names only)"
    - "Structured error envelope { error: { code, message, details? }, meta: { requestId } } with redaction"
    - "Strict single-slash internal returnTo validation rejecting external URLs, protocol-relative URLs, backslashes, control chars, /auth/*, and /api/*"
    - "Zero-native-addon Prisma 6 pin on Node.js v26.13.1"

key-files:
  created:
    - package.json
    - package-lock.json
    - tsconfig.json
    - next.config.ts
    - postcss.config.mjs
    - eslint.config.mjs
    - vitest.config.ts
    - .env.example
    - src/app/globals.css
    - src/server/env.ts
    - src/server/errors.ts
    - src/lib/security/redirect.ts
    - src/lib/utils.ts
    - tests/unit/env-errors-redirect.test.ts
  modified:
    - .gitignore

key-decisions:
  - "Kept Node.js v26.13.1 without creating .nvmrc — npm install, Prisma 6.19.3 CLI/engines, Vitest, TypeScript, and ESLint all succeeded cleanly."
  - "Pinned prisma@^6 and @prisma/client@^6 (resolved to 6.19.3) to avoid Prisma 7 better-sqlite3 native build risk on Node 26."
  - "Used Next.js 15.5.31 with FlatCompat ESLint 9 config and excluded @google/genai, @modelcontextprotocol/sdk, and Argon2 as planned."
  - "Omitted server-only npm package in src/server/env.ts to preserve clean Vitest and tsx seed compatibility while keeping the module strictly inside src/server/."

patterns-established:
  - "Error responses use toErrorResponse(error, requestId) and never leak DB details, stack traces, or credentials."
  - "Tailwind v4 @theme inline tokens match DESIGN_SYSTEM.md palette and typography CSS vars."

requirements-completed:
  - AUTH-05

coverage:
  - id: D1
    description: "Next.js 15 + TypeScript + Tailwind v4 + Prisma 6 + Vitest workspace runs on local Node.js v26.13.1"
    requirement: AUTH-05
    verification:
      - kind: other
        ref: "node -v && npx prisma -v && npm run typecheck && npm run lint"
        status: pass
    human_judgment: false
  - id: D2
    description: "Env validation, AI mode detection, structured error redaction, and strict internal returnTo redirect sanitization"
    requirement: AUTH-05
    verification:
      - kind: unit
        ref: "tests/unit/env-errors-redirect.test.ts (29/29 passed)"
        status: pass
    human_judgment: false

duration: 5min
completed: 2026-12-23
status: complete
---

# Phase 1 Plan 01: Workspace Bootstrap & Core Utilities Summary

**Bootstrapped Next.js 15.5.31, TypeScript 5.9.3, Tailwind CSS 4.3.5, Prisma 6.19.3, and Vitest 3.2.7 on Node.js v26.13.1 with editorial design tokens, baseline security headers, Zod env validation, redacted error envelopes, and strict internal `returnTo` sanitization.**

## Performance

- **Duration:** ~5 min
- **Tasks:** 3/3 completed
- **Files created:** 14 (plus `01-01-SUMMARY.md`)
- **Files modified:** 1 (`.gitignore`)

## Installed Runtime & Package Versions

- **Node.js:** `v26.13.1` (no `.nvmrc` created)
- **npm:** `11.20.0`
- **Next.js:** `next@15.5.31`
- **React:** `react@19.3.1`, `react-dom@19.3.1`
- **Prisma:** `prisma@6.19.3`, `@prisma/client@6.19.3` (engines: `libquery_engine-darwin-arm64.dylib.node`, `schema-engine-darwin-arm64`)
- **Tailwind CSS:** `tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5`
- **TypeScript:** `typescript@5.9.3` (`@types/node@22.20.8`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`)
- **Validation & Utilities:** `zod@3.25.76`, `lucide-react@0.511.0`, `clsx@2.1.1`, `tailwind-merge@3.7.3`
- **Testing & Tooling:** `vitest@3.2.7`, `tsx@4.23.16`, `eslint@9.39.5`, `eslint-config-next@15.5.31`
- **Explicitly deferred (not installed):** `@google/genai`, `@modelcontextprotocol/sdk`, Argon2

## Verification Results

All checks exited with code `0` on Node.js `v26.13.1`:

- `node -v`: `v26.13.1`
- `npx prisma -v`: `prisma 6.19.3`, `@prisma/client 6.19.3`, `darwin-arm64` query & schema engines resolved cleanly
- `npm test -- tests/unit/env-errors-redirect.test.ts`: **1 test file passed, 29/29 tests passed** (`188ms`)
- `npm run typecheck`: **0 errors**
- `npm run lint`: **0 errors, 0 warnings**
- `package.json` scripts confirmed: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `db:generate`, `db:migrate`, `db:deploy`, `db:seed`

## Files Created/Modified

### Created
- `package.json` — Dependencies (Prisma pinned to `^6`, zero paid/deferred packages) and all Phase 1+ npm scripts
- `package-lock.json` — Locked dependency tree
- `tsconfig.json` — Strict TypeScript config (`strict: true`, `noUncheckedIndexedAccess: true`, `@/*` -> `./src/*`, Next plugin)
- `next.config.ts` — `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and pragmatic baseline CSP
- `postcss.config.mjs` — `@tailwindcss/postcss` plugin config
- `eslint.config.mjs` — ESLint 9 flat config via `FlatCompat` extending `next/core-web-vitals` and `next/typescript`, ignoring `.agents/`, `.planning/`, `.next/`, `node_modules/`, etc.
- `vitest.config.ts` — Node test environment with `@` alias to `./src`
- `.env.example` — Placeholder-only env template (`GEMINI_API_KEY=""`, `DEMO_USER_PASSWORD=""`, local-dev passphrase guidance)
- `src/app/globals.css` — Tailwind v4 `@import "tailwindcss";`, `@theme inline` tokens from `DESIGN_SYSTEM.md`, `:focus-visible` ring, and `prefers-reduced-motion` guard
- `src/server/env.ts` — `getServerEnv(rawEnv?)` Zod validator (error messages list variable names only, never values) and `getAiMode(rawEnv?)` (`"gemini"` vs `"local_fallback"`)
- `src/server/errors.ts` — `ErrorCode`, `AppError`, `createRequestId()`, `redactSensitiveString()` (redacts `Bearer`, `tg_mcp_`, `tg_session=`, `AIza`, `cnf_`, `hv_`), and `toErrorResponse()`
- `src/lib/security/redirect.ts` — `sanitizeReturnTo(raw, fallback)` rejecting external URLs, protocol-relative URLs, backslashes, control chars, scheme colons, `/auth/*`, `/api/*`, and >2048-char values
- `src/lib/utils.ts` — `cn()` helper combining `clsx` and `tailwind-merge`
- `tests/unit/env-errors-redirect.test.ts` — 29 unit tests covering env validation, AI mode, error envelope/redaction, and `returnTo` edge cases

### Modified
- `.gitignore` — Preserved all 6 existing entries and appended ignores for `node_modules/`, `.next/`, `out/`, `coverage/`, `*.tsbuildinfo`, `next-env.d.ts`, `prisma/*.db*`, `tests/**/*.db*`, and `.DS_Store`

## Decisions Made
- Pinned `next@^15` (`15.5.31`) + `react@^19` (`19.3.1`) + `eslint@^9` (`9.39.5`) alongside `prisma@^6` (`6.19.3`) and `zod@^3.25.0` (`3.25.76`) for maximum stability and zero-native-addon compatibility on Node `v26.13.1`.
- Kept `next.config.ts` CSP pragmatic (`'unsafe-inline'` for Next.js App Router hydration/dev) with a comment noting future nonce tightening.
- Excluded `server-only` npm dependency from `src/server/env.ts` so Vitest and `tsx prisma/seed.ts` can import it directly.

## Deviations from Plan
None - plan executed exactly as written. (Note: combined commit of Plan 01-01 files plus `01-01-SUMMARY.md` as directed by orchestrator instructions.)

## Issues Encountered & Risks Noticed
- **npm 11 `allowScripts` warning:** `npm install` warned that 4 packages (`esbuild@0.28.2`, `prisma@6.19.3`, `@prisma/client@6.19.3`, `@prisma/engines@6.19.3`) have install scripts not yet covered by `allowScripts`. `npx prisma -v` and Vitest (`esbuild`) worked cleanly on Node `v26.13.1`, but **Wave 2 (`01-02`)** should confirm `npm run db:generate` and `npm run db:migrate` execute cleanly (and approve scripts via `npm install-scripts approve` only if blocked).
- **`npm audit` notice:** `npm install` reported 10 vulnerabilities (2 moderate, 6 high, 2 critical) across transitive dependencies. No `npm audit fix` was run in Plan 01-01 to avoid unintended breaking upgrades; triage before release.
- **`eslint@9.39.5` deprecation notice:** Printed by npm 11, though `npm run lint` runs cleanly with 0 errors/warnings.

## Self-Check: PASSED
- All 14 created/modified plan files and `01-01-SUMMARY.md` verified on disk.
- Pre-existing `.agents/`, `.planning/` (other files), `GEMINI.md`, and existing `.gitignore` entries preserved untouched.
- Zero `.env` file created or committed; zero secrets in `.env.example` or source files.

## Next Phase Readiness
- Ready for parallel Wave 2 execution of **01-02** (Prisma schema, SQLite migration, demo user seed, `/api/health`) and **01-03** (Editorial layout, fonts, global nav shell, placeholder pages).
- No blockers for Wave 2.

---
*Phase: 01-foundation-auth-database-baseline*
*Completed: 2026-12-23*
