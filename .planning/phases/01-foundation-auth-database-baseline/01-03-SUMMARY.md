---
phase: 01-foundation-auth-database-baseline
plan: "03"
subsystem: ui
tags: [nextjs, app-router, tailwind-v4, next-font-google, accessibility, editorial-shell]

requires:
  - phase: 01-foundation-auth-database-baseline
    provides: "Next.js App Router scaffold, Tailwind v4 design tokens in globals.css, cn() helper"
provides:
  - "Root editorial layout loading Fraunces, Plus Jakarta Sans, and JetBrains Mono via next/font/google"
  - "Accessible UI primitives: Button (with buttonVariants), Input (with label/hint/error), and Card family"
  - "Responsive SiteHeader with optional user/signOutSlot props, accessible MobileNav drawer, SiteFooter, and PlaceholderPage shell"
  - "Editorial home baseline (/) and non-404 phase-labeled shells for /discover, /concierge, /orders, /developers, and /preferences"
affects: [01-04, phase-2, phase-3, phase-4, phase-6, phase-7, phase-8]

actuals:
  tokens: 8981
  tasks: 3
  commits: 0 # Orchestrator commits sequentially after parallel Wave 2 completes

tech-stack:
  added: []
  patterns:
    - "buttonVariants() helper for styling Next.js <Link> elements without nested button-in-link HTML"
    - "Single shared NAV_LINKS array passed from Server Component SiteHeader to Client Component MobileNav"
    - "Slot-based header composition (user + signOutSlot) keeping layout decoupled from auth/DB until Plan 01-04"
    - "WCAG AA+ editorial color pairings with icon+text dietary badges (never color alone)"

key-files:
  created:
    - src/components/ui/button.tsx
    - src/components/ui/input.tsx
    - src/components/ui/card.tsx
    - src/components/layout/site-header.tsx
    - src/components/layout/mobile-nav.tsx
    - src/components/layout/site-footer.tsx
    - src/components/layout/placeholder-page.tsx
    - src/app/layout.tsx
    - src/app/page.tsx
    - src/app/discover/page.tsx
    - src/app/concierge/page.tsx
    - src/app/orders/page.tsx
    - src/app/developers/page.tsx
    - src/app/preferences/page.tsx
  modified: []

key-decisions:
  - "Used React.forwardRef with explicit displayName for Button, Input, and Card primitives for broad compatibility alongside React 19."
  - "Kept SiteHeader as a Server Component with structural SiteHeaderUser + signOutSlot props so Plan 01-04 can wire live session auth without changing MobileNav."
  - "Rendered Eggetarian seal label in text-safety-warn (#92400E) while retaining text-diet-egg (#A16207) on the icon to ensure crisp WCAG AA+ contrast for small text over warm stone."
  - "Omitted premature onClick={closeMenu} around signOutSlot in MobileNav and closed on pathname change so form-based sign-out actions are not unmounted mid-submit."

patterns-established:
  - "Editorial route placeholders use PlaceholderPage with explicit phase labels and zero fabricated restaurants/dishes/reviews."
  - "Skip-to-content link targets #main-content on <main> with >=44px mobile touch targets across interactive controls."

requirements-completed:
  - AUTH-03

coverage:
  - id: D1
    description: "Editorial typography (Fraunces, Plus Jakarta Sans, JetBrains Mono) loaded via next/font/google on warm porcelain stone (#FAF7F2)"
    requirement: "AUTH-03"
    verification:
      - kind: other
        ref: "npx eslint src/app/layout.tsx (pass); initial npm run typecheck && npm run lint (pass)"
        status: pass
    human_judgment: true
    rationale: "Visual rendering, font swap behavior, and aesthetic polish require browser inspection once Wave 3/build completes."
  - id: D2
    description: "Responsive SiteHeader, MobileNav (Escape close, >=44px targets), SiteFooter, and skip-to-content landmark wiring"
    requirement: "AUTH-03"
    verification:
      - kind: other
        ref: "npx eslint on all 14 Plan 01-03 files (pass)"
        status: pass
    human_judgment: true
    rationale: "Responsive drawer behavior at 375px and keyboard focus return should be verified interactively in the browser."
  - id: D3
    description: "Non-404 editorial home shell and phase-labeled route placeholders with zero fabricated catalog content"
    requirement: "AUTH-03"
    verification:
      - kind: other
        ref: "All 6 route files created and lint-clean"
        status: pass
    human_judgment: false

duration: "~5min"
completed: 2026-12-23
status: complete
---

# Phase 1 Plan 03: Editorial Shell, Typography & Route Placeholders Summary

**Warm porcelain editorial application shell with Fraunces/Plus Jakarta Sans/JetBrains Mono fonts, accessible Button/Input/Card primitives, slot-ready SiteHeader + Escape-closable MobileNav, and phase-honest shells for all six top-level routes**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-12-23T07:05:27Z
- **Completed:** 2026-12-23
- **Tasks:** 3
- **Files created:** 14
- **Files modified:** 0

## Accomplishments
- Created minimal, accessible, brand-aligned UI primitives (`Button` + `buttonVariants`, `Input` with label/hint/error/`aria-invalid` associations, and `Card` composition components) without extra dependencies.
- Built root `src/app/layout.tsx` loading `Fraunces`, `Plus Jakarta Sans`, and `JetBrains Mono` via `next/font/google`, warm porcelain canvas (`#FAF7F2`), skip-to-content link targeting `#main-content`, `<SiteHeader user={null} />`, `<main>`, and `<SiteFooter />`.
- Implemented responsive `SiteHeader` and `MobileNav` sharing a single `NAV_LINKS` definition, `SiteHeaderUser` + `signOutSlot` props ready for Plan `01-04`, Escape-key close with focus restoration, `aria-current="page"`, and `>=44px` mobile touch targets.
- Created editorial home shell (`/`) highlighting the six mandatory cities and dietary/safety architecture strip (icon + text + color badges, zero fabricated restaurants/dishes/reviews) plus honest `PlaceholderPage` shells for `/discover`, `/concierge`, `/orders`, `/developers`, and `/preferences`.

## Task Commits

Commits intentionally skipped per Wave 2 parallel execution instructions — the orchestrator will commit Plans `01-02` and `01-03` sequentially to avoid `.git/index.lock` contention.

1. **Task 1: Create accessible editorial UI primitives (Button, Input, Card)** — pending orchestrator commit
2. **Task 2: Build responsive SiteHeader, MobileNav, SiteFooter & root editorial layout** — pending orchestrator commit
3. **Task 3: Create Phase 1 editorial home shell & phase-labeled route placeholders** — pending orchestrator commit

## Files Created/Modified
- `src/components/ui/button.tsx` - Accessible Button primitive and `buttonVariants()` helper (`primary`, `secondary`, `warm`, `ghost`, `destructive`; `sm`/`md`/`lg`).
- `src/components/ui/input.tsx` - Forward-ref accessible Input primitive with optional label, hint, inline `role="alert"` error, and `aria-invalid` / `aria-describedby` wiring.
- `src/components/ui/card.tsx` - Editorial Card surface family (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`).
- `src/components/layout/site-header.tsx` - Sticky Server Component header exporting `NAV_LINKS` and accepting optional `user` + `signOutSlot`.
- `src/components/layout/mobile-nav.tsx` - Accessible Client Component mobile drawer with Escape close, focus restoration, backdrop click close, pathname auto-close, and `>=44px` targets.
- `src/components/layout/site-footer.tsx` - Hairline-separated editorial footer with quick navigation links.
- `src/components/layout/placeholder-page.tsx` - Shared editorial placeholder shell for upcoming phase routes.
- `src/app/layout.tsx` - Root layout loading Google Font CSS variables, skip link, header, `<main id="main-content">`, and footer.
- `src/app/page.tsx` - Restrained Phase 1 editorial welcome shell with six mandatory cities, dietary seals, and safety/architecture pillars.
- `src/app/discover/page.tsx` - Phase 2 placeholder shell.
- `src/app/concierge/page.tsx` - Phase 4 placeholder shell.
- `src/app/orders/page.tsx` - Phase 3 placeholder shell.
- `src/app/developers/page.tsx` - Phases 6 & 7 placeholder shell.
- `src/app/preferences/page.tsx` - Phases 1 & 2 transition placeholder shell.

## Decisions Made
- Used `SiteHeaderUser` (`{ name?: string | null; email: string; isDemoUser?: boolean }`) + `signOutSlot?: React.ReactNode` so Plan `01-04` can wire live `await getCurrentUser()` and `<LogoutButton />` with zero changes to `SiteHeader` or `MobileNav`.
- Avoided wrapping `signOutSlot` in `onClick={closeMenu}` inside `MobileNav` so form/button sign-out handlers are never unmounted before firing; instead the drawer closes automatically on `pathname` change, Escape, backdrop click, or nav link click.
- Used `text-safety-warn` (`#92400E`) for the small uppercase `Eggetarian` label alongside the `text-diet-egg` (`#A16207`) icon to keep WCAG AA+ contrast on warm stone.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Prevented premature unmount of MobileNav `signOutSlot` on click**
- **Found during:** Post-implementation accessibility & correctness review
- **Issue:** Wrapping `{signOutSlot}` in `<div onClick={closeMenu}>` could unmount a `<form>` sign-out button on click before submit completes in some browsers, and the backdrop used a duplicate `<button>` element.
- **Fix:** Removed `onClick={closeMenu}` around `signOutSlot`, added `useEffect` to close drawer on `pathname` change, and changed the backdrop to `<div aria-hidden="true">`.
- **Files modified:** `src/components/layout/mobile-nav.tsx`
- **Verification:** `npx eslint` on all 14 Plan `01-03` files exited 0.

**2. [Rule 2 - Missing Critical] Ensured WCAG AA+ text contrast on Eggetarian dietary seal**
- **Found during:** Post-implementation contrast review
- **Issue:** `#A16207` small uppercase label text over tinted `#FAF7F2` sits near ~4.45:1 contrast.
- **Fix:** Kept `#A16207` on the icon and used `#92400E` (`text-safety-warn`) for the small label text.
- **Files modified:** `src/app/page.tsx`
- **Verification:** `npx eslint` on all 14 Plan `01-03` files exited 0.

---

**Total deviations:** 2 auto-fixed (1 Rule 1 bug, 1 Rule 2 accessibility contrast)
**Impact on plan:** Minor targeted quality fixes; strictly inside Plan `01-03` files.

## Verification Outputs

1. **First run (prior to polish):** `npm run typecheck && npm run lint` → exit code `0` (zero errors, zero warnings).
2. **After polish:**
   - `npm run typecheck` → exit code `2` due to **1 error outside Plan `01-03` scope** in parallel Plan `01-02`'s file: `tests/integration/db-seed-health.test.ts:254:35 - error TS2339: Property '$disconnect' does not exist on type 'never'`. Zero TypeScript errors in any Plan `01-03` file.
   - `npx eslint src/app/layout.tsx src/app/page.tsx src/app/discover/page.tsx src/app/concierge/page.tsx src/app/orders/page.tsx src/app/developers/page.tsx src/app/preferences/page.tsx src/components/ui/button.tsx src/components/ui/input.tsx src/components/ui/card.tsx src/components/layout/site-header.tsx src/components/layout/site-footer.tsx src/components/layout/mobile-nav.tsx src/components/layout/placeholder-page.tsx` → exit code `0` (zero errors, zero warnings).
3. **`npm run build`:** Intentionally not run per parallel Wave 2 instructions.

## Issues Encountered
- Concurrent Wave 2 execution (`01-02`) briefly introduced a TS error in `tests/integration/db-seed-health.test.ts:254` during the second `npm run typecheck` run; left untouched per strict file-ownership isolation.

## Self-Check: PASSED
- All 14 Plan `01-03` files exist on disk (35,923 bytes total).
- Zero edits to `package.json`, `prisma/**`, `src/server/**`, `src/app/api/**`, or `tests/**`.
- Zero `git commit` executed (deferred to orchestrator).
- Zero fabricated restaurant/menu/review content.

## Next Phase Readiness
- Ready for Plan `01-04`: replace `<SiteHeader user={null} />` in `src/app/layout.tsx` with live `await getCurrentUser()` and `<LogoutButton />` in `signOutSlot`, add `/auth/sign-in` and `/auth/sign-up`, and protect `/preferences`.

---
*Phase: 01-foundation-auth-database-baseline*
*Completed: 2026-12-23*
