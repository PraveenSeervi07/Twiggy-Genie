# Twiggy Genie — Stage 2: Purposeful Motion & Live Agent UX Plan

**Status:** Planning-only audit (no code, dependencies, or schema modified)  
**Target Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · CSS / SVG / optional zero-bloat Web Animations  
**Core Rule:** Food intelligence, dietary/allergen safety, and live agent clarity outrank decorative animation. Homepage already has `Culinary3DShowcase` (CSS pointer-tilt); Stage 2 must not duplicate it. *Ingredient Exploded View* is reserved for Stage 3.

---

## 1. Full 17-Effect Evaluation Matrix

| # | Effect | Original Concept & Source | Best Twiggy Genie Use Case & Exact Location | UX Value & User Benefit | Perf / Mobile / A11y / Reduced-Motion Risks | Stack Compatibility & Dependencies | Decision | Priority & Reason |
|---|---|---|---|---|---|---|---|---|
| 1 | **Liquid Distortion** | SVG `feTurbulence` / WebGL displacement ripple (K2 Design Lab) | Subtle hover ripple on editorial hero photography | Low — looks decorative rather than trustworthy | High GPU/repaint cost on mobile; SVG filters can blur text/edges | Next 15/React 19 OK; zero-dep SVG, but heavy paint | **REJECT** | Low UX value; undermines calm, high-trust food intelligence |
| 2 | **Venom Button** | Gooey SVG metaball hover merge on CTAs (21st.dev / Web Effects) | Primary CTA hover | Low — playful gimmick vs editorial food concierge | SVG `feGaussianBlur` + `feColorMatrix` hurts sharp typography & contrast | CSS/SVG only; no deps | **REJECT** | Distracting on transactional/safety CTAs |
| 3 | **Spiral Gallery** | Scroll-linked curved/spiral card progression (MotionSites AI / K2 Design Lab) | Featured 6-city kitchen strip on `/discover` | Medium — encourages browsing across cities | Scroll-jacking risk on mobile; disorienting under reduced motion | CSS `scroll-timeline` / IntersectionObserver; zero deps | **DEFER** | Nice-to-have; `/discover` grid clarity comes first |
| 4 | **Particle Portrait** | Canvas particle silhouette (React Bits / Web Effects) | None | Very Low — no portrait subject | High CPU/battery drain, zero semantic value | Canvas / Three.js | **REJECT** | Irrelevant to food ordering & safety |
| 5 | **Image Accordion** | Horizontal/vertical flex-grow photo panels (21st.dev / MotionSites AI) | 6-city culinary showcase strip on `/` (`src/app/page.tsx`) | **High** — showcases all 6 cities cleanly with real photography | Must support keyboard focus (`<Link>`/`button`) and stack cleanly on 375px mobile | Pure CSS `flex` + Tailwind transitions; **0 deps** | **IMPLEMENT** | **P1** — High visual impact, zero JS bloat, great mobile/keyboard fallback |
| 6 | **ASCII Animation** | Monospace character-frame animation (React Bits / Web Effects) | Subtle MCP protocol terminal preview on `/developers` | Low — niche developer Easter egg | Screen readers must skip (`aria-hidden="true"`); low contrast risk | Lightweight React `requestAnimationFrame` or CSS; 0 deps | **DEFER** | Low priority; `/developers` token UX matters more |
| 7 | **3D Parallax** | Perspective tilt / layered Z-depth (`Culinary3DShowcase`) | Already implemented in `src/components/home/culinary-3d-showcase.tsx` | Medium — adds depth to hero | Already guarded by `prefers-reduced-motion` | Already implemented (0 deps) | **MODIFY-COMBINE** | Already present on `/`; do not duplicate elsewhere |
| 8 | **Dither Explosion** | Pixel-dither dissolve shader (Web Effects) | None | Very Low — noisy visual artifact | Shader/canvas overhead, poor legibility | WebGL/Canvas | **REJECT** | Clashes with warm ivory editorial aesthetic |
| 9 | **Particle Scatter** | Interactive particle dispersion (React Bits) | None | Very Low — visual clutter | High mobile battery/CPU cost, motion-sensitivity trigger | Canvas | **REJECT** | Hurts calm culinary clarity |
| 10 | **Blueprint Reveal** | Technical hairline grid + staged clip-path reveal (K2 Design Lab) | `IngredientIntelligencePanel` (`src/components/catalog/ingredient-intelligence-panel.tsx`) & `/reliability` | **High** — visually reinforces "verified inspection" of ingredients, allergens & transparency score | Must animate height/opacity/clip-path cleanly and disable under `prefers-reduced-motion` | Pure CSS `@keyframes` / Tailwind; **0 deps** | **IMPLEMENT** | **P1** — Directly reinforces food transparency & safety trust |
| 11 | **Gravity Page** | 2D physics-falling UI elements (Web Effects) | None | Very Low — breaks layout & usability | Severe a11y, keyboard, and usability failure | Physics engine (`matter-js`) | **REJECT** | Unusable for real ordering |
| 12 | **Exploded View** | Multi-layer Z-axis / scroll-separated dish layers | Dish ingredient breakdown | High for signature Stage 3 demo | Heavy 3D/scroll complexity | GSAP + R3F (Stage 3 scope) | **DEFER** | Explicitly reserved for **Stage 3** |
| 13 | **Jelly Scroll** | Scroll-velocity skew/squash on containers (Web Effects) | None | Very Low — distracting rubbery feel | Vestibular/motion-sickness risk | JS scroll listener | **REJECT** | Unprofessional for food safety UI |
| 14 | **Page Road** | SVG path + progressive milestone illumination (K2 Design Lab) | Live Order Journey on `src/app/orders/[id]/page.tsx` | **High** — turns static order events into an intuitive live journey | SVG `stroke-dashoffset` is GPU-friendly; provide static solid path under reduced motion | Inline SVG + CSS transition; **0 deps** | **IMPLEMENT** | **P1** — Clear functional storytelling for `confirmed → preparing → out_for_delivery → delivered` |
| 15 | **Flavor Spin** | Radial rotating selector wheel (MotionSites AI) | Dietary/cuisine quick-filter experiment | Medium — playful filter, but slower than chips | Poor keyboard/mobile ergonomics compared to pills | CSS/SVG | **REJECT** | Existing filter chips in `discover-explorer.tsx` are faster & more accessible |
| 16 | **Photo Tunnel** | WebGL Z-axis photo corridor (Web Effects) | None | Very Low — disorienting tunnel | Heavy WebGL, poor mobile FPS, vestibular risk | Three.js | **REJECT** | No functional benefit |
| 17 | **Letter Portal** | Mask/zoom typography portal transition (K2 Design Lab) | Hero display headline intro | Low — slows perceived LCP | Risks hurting LCP & First Contentful Paint on `/` | CSS/GSAP | **REJECT** | Hurts LCP performance on landing page |

---

## 2. Recommended Final Shortlist (Ranked by Priority)

1. **P0 — Live Multi-Step Agent Plan & Memory Feedback (`ConciergeWorkspace`)**
   - *Why:* Stage 2's highest-value UX gap—`orchestrator.ts` already streams `plan_created`, `plan_step_update`, and `plan_completed` SSE events, but `concierge-workspace.tsx` does not yet render them! Showing a live animated step checklist (`pending → ready → running → completed / halted_for_user / skipped`) + subtle state pulse on `FoodMemoryPanel` and `ActivityTimelinePanel` makes agent reasoning transparent.
2. **P1 — Blueprint Reveal (`IngredientIntelligencePanel` & Food Transparency)**
   - *Why:* Turns ingredient, Jain, allergen, and Food Transparency Score inspection into a crisp, trustworthy "culinary blueprint" reveal using pure CSS transitions.
3. **P1 — Page Road (`OrderDetailPage`)**
   - *Why:* Replaces the plain vertical list on `/orders/[id]` with an SVG milestone road (`confirmed → preparing → out_for_delivery → delivered` / `cancelled`) synced to `order.statusEvents`.
4. **P1 — 6-City Image Accordion (`HomePage`)**
   - *Why:* Showcases the 6 mandatory cities (using the real restaurant photography from Stage 1 + `EditorialPlaceholder` fallback) in an interactive, keyboard-accessible horizontal accordion below the hero.

*Dependency decision:* All 4 shortlist items can be built with **0 new npm packages** (React 19 + Tailwind CSS 4 + inline SVG + CSS transitions), avoiding bundle bloat and React 19 peer-dependency friction.

---

## 3. Page-by-Page Motion & Interaction Plan

- **Homepage (`/` — `src/app/page.tsx`):**
  - Keep existing `Culinary3DShowcase` intact (no duplicate 3D card).
  - Add a **6-City Image Accordion** section (`CityAccordion`) linking to `/discover?city=...` with smooth `flex-[2.5]` hover/focus expansion and `EditorialPlaceholder` fallback for cities with pending photos.
- **Concierge (`/concierge` — `src/components/concierge/concierge-workspace.tsx`):**
  - Handle `plan_created`, `plan_step_update`, and `plan_completed` SSE events in `sendMessage` state.
  - Render an inline **Live Agent Plan Card** showing ordered steps, dependency badges, active spinner/pulse on `running`, check/warn icons on `completed`/`halted_for_user`/`blocked`, and auto-refresh `ActivityTimelinePanel` & `FoodMemoryPanel` on `done`.
- **Restaurant Detail (`/restaurants/[slug]` — `src/components/catalog/ingredient-intelligence-panel.tsx`):**
  - Upgrade `IngredientIntelligencePanel` with a **Blueprint Reveal** (hairline grid backdrop + staged opacity/translate reveal of key ingredients, dietary/Jain fit, allergen confidence, and Food Transparency Score).
- **Order Journey (`/orders/[id]` — `src/app/orders/[id]/page.tsx`):**
  - Add a **Page Road** SVG progress track (`OrderJourneyRoad`) above the timestamped event list, animating `stroke-dashoffset` between completed milestones.

---

## 4. Proposed Implementation Sequence

1. **Step 1 — Shared Motion Utility & Reduced-Motion Check (`globals.css`):** Verify `prefers-reduced-motion: reduce` covers all new keyframe/transition classes.
2. **Step 2 — Live Agent Plan & Memory/Timeline Sync (`concierge-workspace.tsx`, `food-memory-panel.tsx`, `activity-timeline-panel.tsx`):** Wire `plan_*` SSE events + refresh trigger prop so timeline and memory panels update immediately after a turn completes.
3. **Step 3 — Blueprint Reveal (`ingredient-intelligence-panel.tsx`):** Add blueprint hairline styling and smooth reveal transition.
4. **Step 4 — Page Road (`src/components/orders/order-journey-road.tsx` + `src/app/orders/[id]/page.tsx`):** Build and integrate the SVG order road.
5. **Step 5 — 6-City Image Accordion (`src/components/home/city-accordion.tsx` + `src/app/page.tsx`):** Query 1 representative restaurant per city from Prisma and render the accordion.
6. **Step 6 — Verification:** Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, plus keyboard & reduced-motion checks.

---

## 5. Performance & Accessibility Guardrails

- **Zero new heavy runtime libraries:** No Three.js, GSAP, or Matter.js in Stage 2 (keeps First Load JS under current ~115–128 kB).
- **`prefers-reduced-motion: reduce`:** Already enforced globally in `src/app/globals.css`; all JS-driven animations (if any) must also check `window.matchMedia("(prefers-reduced-motion: reduce)").matches`.
- **Keyboard & Screen Reader Parity:** Accordion panels use native `<Link>` / `<button>` with `focus-visible` rings; decorative SVG/blueprint grids use `aria-hidden="true"`; live agent plan updates use `aria-live="polite"`.
- **Mobile 375px:** Image Accordion stacks cleanly into a 2-column or vertical card list below `md:` (`768px`) to prevent cramped horizontal squeezing.

---

## 6. Exact Files Likely Affected (Future Implementation)

- `src/app/globals.css` (optional subtle blueprint/reveal utility classes)
- `src/components/concierge/concierge-workspace.tsx` (live `plan_*` SSE state + plan card + timeline/memory refresh key)
- `src/components/concierge/food-memory-panel.tsx` & `src/components/concierge/activity-timeline-panel.tsx` (optional `refreshKey` prop)
- `src/components/catalog/ingredient-intelligence-panel.tsx` (Blueprint Reveal)
- `src/components/orders/order-journey-road.tsx` (new) & `src/app/orders/[id]/page.tsx` (Page Road integration)
- `src/components/home/city-accordion.tsx` (new) & `src/app/page.tsx` (6-City Image Accordion)
