# Design System & Information Architecture: Twiggy Genie

**Date:** 2026-12-23
**Informed by:** `frontend-design` and `react-patterns` specialist skills.
**Status:** Design contract & resource evaluation ONLY — **no visual effects or UI libraries installed yet.**

---

## 1. Aesthetic Thesis (Frontend Design Mandate)

### 1.1 Purpose
Enable diners to explore curated food across six Indian cities, verify dietary/allergen safety at a glance, collaborate naturally with an AI culinary concierge, and complete high-trust orders without friction or clutter.

### 1.2 Dominant Tone (Max 2 Blended)
**Editorial / Culinary Magazine** + **Refined Warm Minimalism**
- Inspired by modern culinary monographs, tasting menus, and artisanal hospitality — **never** neon-dark "AI SaaS" dashboards and **never** discount-heavy red/orange food-aggregator grids.

### 1.3 Differentiation Anchor
> *"If Twiggy Genie were screenshotted with the logo removed, how would someone recognize it?"*

1. **The "Tabletop Split" Typography & Composition**: Editorial serif headlines paired with crisp geometric sans metadata and monospaced INR/paise & safety-ledger numbers on warm porcelain stone (`#FAF7F2`).
2. **The Safety Seal Strip**: Every dish card carries a calm, unmistakable typographic dietary & allergen-confidence seal (`JAIN · VERIFIED`, `VEG · DECLARED`, `CHECK ALLERGENS`) — color-coded *and* icon/text-labeled (never color-alone) — styled like fine menu tasting notes rather than loud warning banners.
3. **The Concierge Rail (Not a Floating Chat Bubble)**: Structured editorial recommendation cards, comparison matrices, and tactile **Order Preview Ledgers** (like a printed bistro check with perforated confirmation receipt styling) appear directly inside the page flow.

---

## 2. Visual Identity System

### 2.1 Color Palette (Light-First Editorial, High Contrast WCAG AA+)

| Token | Role | Hex | Contrast Notes |
|-------|------|-----|----------------|
| `--surface-canvas` | Primary warm paper background | `#FAF7F2` | Base canvas |
| `--surface-card` | Elevated card / ledger surface | `#FFFFFF` | Clean separation over warm stone |
| `--surface-subtle` | Secondary section / filter tray | `#F2ECE2` | Soft editorial banding |
| `--ink-primary` | Headlines & body text | `#1C1917` | > 15:1 on `#FAF7F2` |
| `--ink-secondary` | Captions, metadata, labels | `#57534E` | > 7:1 on `#FAF7F2` |
| `--accent-primary` | Deep Tamarind / Forest Green (primary CTA, safe verified) | `#1B4332` | > 10:1 white text on button |
| `--accent-warm` | Roasted Saffron / Terracotta (editorial highlights, hover, >₹2k callout accents) | `#B45309` | ≥ 4.8:1 with dark/white pairings (never low-contrast pastel orange) |
| `--diet-veg` | Veg / Jain verified marker | `#15803D` | Paired with dot-in-square + text label |
| `--diet-jain` | Jain strict marker | `#0F766E` | Paired with leaf/lotus badge + "JAIN" text |
| `--diet-egg` | Eggetarian marker | `#A16207` | Paired with triangle/egg badge + "EGG" text |
| `--diet-nonveg` | Non-veg marker | `#B91C1C` | Paired with diamond/dot badge + "NON-VEG" text |
| `--safety-warn` | Unknown allergen / >₹2,000 confirmation alert | `#92400E` on `#FEF3C7` | High readability, calm urgency |
| `--safety-block` | Hard policy violation / blocked action | `#991B1B` on `#FEE2E2` | Crisp destructive/error state |
| `--border-hairline` | Editorial dividers & ledger rules | `#E5DDD0` | Subtle structural grid |

*Note: An optional high-contrast dark theme can be considered in P2, but v1 focuses deeply on crafting one immaculate light editorial identity with zero washed-out dark-mode shortcuts.*

### 2.2 Typography Hierarchy (via `next/font/google` — free, zero-CLS, self-hosted by Next.js)
- **Display / Editorial Serif**: `Fraunces` (optical size variable serif) — hero statements, restaurant titles, section chapters, tasting-note pull quotes.
- **Body / UI Sans**: `Plus Jakarta Sans` — clean, warm geometric readability across navigation, cards, forms, and concierge prose.
- **Tabular / Ledger Mono**: `JetBrains Mono` (tabular-nums) — INR prices, confirmation IDs, MCP tool names, eval assertions, timestamps, and ETA counters.

### 2.3 Food Imagery Direction
- **No broken URLs or watermarked stock**: Images must be locally stored under `public/images/` (or verified free-license assets such as Unsplash/Pexels downloaded with attribution tracked in `public/images/ATTRIBUTION.md`, or custom-generated original assets) — **zero paid stock subscriptions**.
- Consistent editorial crop ratios: `16:10` hero restaurant banners, `4:3` dish cards, `1:1` cart/comparison thumbnails, subtle warm-grain overlay, lazy-loading via `next/image` with explicit `sizes` and `blurDataURL` placeholders.
- **Fallback state**: Tasteful typographic monogram/pattern placeholder card when an image is unavailable during early development — never a broken image icon.

### 2.4 Motion Principles (Purposeful, Calm, Reduced-Motion First)
- **Personality**: Weighted linen-and-paper elegance — smooth ease-out deceleration (`cubic-bezier(0.22, 1, 0.36, 1)`), subtle vertical lifts (≤ 12px), crisp staggered reveals.
- **Budget**: Animate only GPU-composited properties (`transform`, `opacity`). Zero layout-thrashing blur/height animations on large lists.
- **Mandatory Accessibility**: Wrap app motion in `MotionConfig reducedMotion="user"` (if Framer Motion / `motion` is adopted) and CSS `@media (prefers-reduced-motion: reduce)` guards.
- **Purposeful placements only**:
  1. Hero editorial headline & photography gentle entrance
  2. Scroll-linked progress hairline / section reveal on Landing `/`
  3. Active city / dietary pill shared-layout indicator
  4. Slide-over Concierge Drawer & Cart Ledger transitions
  5. Order Journey timeline step progression pulse (disabled under reduced motion)

---

## 3. Sitemap & Page Responsibilities

| Route | Name | Layout Type | Primary Responsibilities |
|-------|------|-------------|--------------------------|
| `/` | Editorial Home | Scrollable multi-section landing | Value proposition, 6-city culinary strip, interactive dietary/allergen preview selector, "How the Genie Works" visual walkthrough (Discover → Verify → Preview → Confirm), sample editorial spotlight, clear CTAs to `/discover` & `/concierge`, footer with MCP & safety transparency links |
| `/discover` | Restaurant & Dish Explorer | Filterable editorial grid + sticky bar | City switcher (6 mandatory cities), keyword search, cuisine/locality/prep-time/rating filters, dietary (`veg`/`jain`/`eggetarian`/`non_veg`), allergen exclusions, INR budget slider, Smart Meal Match sort, quick Compare tray (2–3 dishes), pagination, empty/loading/error states |
| `/restaurants/[slug]` | Restaurant Monograph | Hero + sticky menu index + 2-col dish list | Full restaurant header, transparency badges, locality & hours, categorized menu navigation, dish cards with dietary/allergen confidence seals, Ingredient Intelligence expandable drawer (P1), add-to-cart controls, restaurant-switch guard |
| `/concierge` | AI Food Concierge | Split workspace (Editorial Canvas + Conversation) | Conversational ordering interface with quick intent chips, visible tool-execution trace (collapsible & transparent — shows `gemini` vs `local_fallback`), embedded rich dish/comparison/budget-optimizer cards, live mini-cart & Order Preview Ledger, confirmation & >₹2,000 step-up modals |
| `/cart` | Cart & Order Preview Ledger | Two-column bistro check layout | Persistent cart editing (qty, notes, remove, clear), safety policy check panel, **Generate Order Preview** button, itemized INR breakdown (subtotal, GST, packaging/delivery, total), countdown timer on `confirmationId`, explicit confirmation checkbox/modal, **High-Value (>₹2,000) Step-Up Verification** screen |
| `/orders` | Order History | Editorial ledger list | Authenticated user's active and past orders, status pills, total INR, quick reorder/view links |
| `/orders/[id]` | Live Order Journey | Timeline + receipt summary | Real-time polling/simulated progression (`confirmed` → `preparing` → `out_for_delivery` → `delivered` / `cancelled`), timestamps, itemized snapshot, clearly-labeled demo advance button (optional/dev), guarded **Cancel Order** action with reason |
| `/preferences` | Taste, Dietary & Safety Profile | Structured form sections | Saved default city, dietary classification (`veg`/`jain`/`eggetarian`/`non_veg`), excluded allergens checklist, default INR budget cap, warning acknowledgement preference, account sign-out |
| `/developers` | MCP, Tokens & Eval Console | Tabbed technical workspace | **Tab 1 — MCP Connection**: Streamable HTTP endpoint info, client config snippet (zero secrets), list of 8 tools & schemas. **Tab 2 — Personal Bearer Tokens**: create (plaintext once), view prefix/expiry, revoke. **Tab 3 — Evaluation Suite**: browse ≥25 eval intents, run evaluations, inspect pass/fail assertions, latency & mode (`gemini` / `local_fallback`) |
| `/auth/sign-in` & `/auth/sign-up` | Authentication | Clean split editorial auth screen | Email + passphrase registration/sign-in, clear inline validation errors, no distracting clutter, safe `returnTo` redirect validation (internal paths only) |

### Persistent Global Chrome
- **Top Navigation Bar**: Brand wordmark (`Twiggy Genie`), concise links (`Discover`, `Concierge`, `Orders`, `Developers`), City indicator pill, Cart counter button (opens `/cart` or quick drawer), Account menu (Links to `/preferences`, Sign In/Out). Transitions cleanly to mobile drawer below `md`.
- **Global Concierge Quick Drawer**: Accessible via non-intrusive pill button on browsing pages so users can refine searches or ask safety questions without losing scroll position.

---

## 4. Design Inspiration Resources Evaluation

*(Evaluated per project brief for visual relevance, React/Next.js compatibility, licensing, performance, accessibility, and implementation complexity. **Nothing has been integrated or installed yet.**)*

### 4.1 MotionSites AI (`https://motionsites.ai/`)
- **What it is**: Paid prompt/template platform for AI site builders (Lovable, Cursor, Bolt, v0) with animated hero/background blueprints and an optional MCP connector.
- **Pricing / License**: Free account allows only 3 prompt copies; full library requires paid packs ($49–$149), quarterly ($129), yearly ($279), or lifetime ($399) plans. Commercial use allowed on paid tiers, prompts only (not maintained npm component library).
- **Visual Relevance**: High for landing-page hero pacing and scroll choreography inspiration.
- **React/Next.js Compatibility**: Indirect (prompts generate code; must manually audit generated Tailwind/App Router/`'use client'` splits).
- **Performance & Accessibility Risk**: Medium-High (video backgrounds and heavy hero animations frequently hurt LCP/CLS and skip `prefers-reduced-motion` unless hand-tuned).
- **Implementation Complexity**: Low to inspect visually, High to clean up generated bloat.
- **Verdict**: **Inspiration / Reference ONLY — DO NOT subscribe or copy prompts.** Violates zero-paid-dependency constraint.

### 4.2 React Bits (`https://reactbits.dev/` / `DavidHDev/react-bits`)
- **What it is**: Popular open-source copy-in component registry (no monolithic npm package) offering TS/JS + Tailwind/CSS source variants.
- **Pricing / License**: **Free tier is MIT + Commons Clause** (free to use/modify in personal, open-source, and commercial apps; cannot resell/repackage the library itself). Pro tier (`pro.reactbits.dev`) is paid — **exclude Pro**.
- **Visual Relevance**: Medium-High if used with extreme restraint (editorial text reveals, magnetic pill hover, subtle spotlight card border). Avoid flashy WebGL particle/matrix/cyberpunk backgrounds that clash with warm culinary editorial aesthetic.
- **React/Next.js Compatibility**: High (copy-in TypeScript + Tailwind files; add `'use client'` cleanly).
- **Performance & Accessibility**: Mixed — lightweight CSS/Motion components are great; Canvas/WebGL shaders are heavy on mobile GPUs and need explicit `prefers-reduced-motion` + dynamic `ssr: false` guards.
- **Implementation Complexity**: Low-Medium (you own copied source code and audit each file).
- **Verdict**: **Selectively adopt 1–2 lightweight MIT+Commons free components max** (after inspecting source in Phase 8) — never WebGL clutter.

### 4.3 21st.dev (`https://21st.dev/`)
- **What it is**: Community component registry & marketplace built for Next.js, Tailwind CSS, and shadcn/ui.
- **Pricing / License**: Free tier capped at 2 copies/day; Builder plan ~$15–$20/mo. Core repo/tooling is mostly MIT, **but individual user-submitted components vary — license must be checked per component before copying**.
- **Visual Relevance**: High for polished functional UI primitives (clean search command palettes, minimalist segmented tabs, refined receipt/card layouts, timeline steppers).
- **React/Next.js Compatibility**: Very High (native Next.js + Tailwind + shadcn/ui conventions).
- **Performance & Accessibility**: Varies by author (Radix-backed primitives have strong a11y; arbitrary animations need audit).
- **Implementation Complexity**: Low (drop-in TS/Tailwind source).
- **Verdict**: **Selective inspiration & at most 1–2 individually MIT-verified, free-tier functional primitives.** Do NOT pay for Builder/Team plans.

### 4.4 Web Effects (General CSS/SVG/Scroll Choreography References)
- **What to consider**: Native CSS scroll-driven animations (progressive enhancement with `@supports`), subtle SVG paper grain overlay (tiny inline SVG data URI or lightweight CSS), Framer Motion / `motion` (MIT) layout transitions, View Transitions API where gracefully supported.
- **Verdict**: **Primary motion approach.** Zero third-party lock-in, tiny bundle size, reliable WCAG `prefers-reduced-motion` compliance, crisp performance.

### 4.5 Recommended Component & Effect Placement Matrix (No Integration Yet)

| Placement | Proposed Effect / Pattern | Preferred Source | Perf / A11y Guard |
|-----------|--------------------------|------------------|-------------------|
| `/` Hero Headline | Subtle split-line fade-up reveal (≤ 500ms) | Custom `motion` or audited React Bits free text reveal | Respect `prefers-reduced-motion`; immediate visibility fallback |
| `/` Section Dividers & Featured Cards | Gentle scroll-triggered fade/lift (`whileInView`, `once: true`) | Custom `motion` | GPU-only (`transform`, `opacity`) |
| `/` City Strip & `/discover` Filter Pills | Smooth shared-element active indicator (`layoutId`) | Custom `motion` + semantic buttons | Full keyboard focus ring, `aria-pressed` |
| `/discover` Dish Cards | Subtle hover elevation + crisp image scale (`1.03`) | Pure CSS Tailwind transitions | Zero JS overhead |
| `/concierge` Streaming & Tool Trace | Smooth message insert + collapsible tool-execution accordion | Native Radix/custom accessible accordion | `aria-live="polite"` for responses |
| `/cart` Confirmation & >₹2k Step-Up | High-contrast modal / bistro-receipt perforated card | Accessible dialog (`@radix-ui/react-dialog` or native `<dialog>`) | Focus trap, `Escape` close, explicit button labels |
| `/orders/[id]` Live Order Journey | Animated timeline connector fill | Pure CSS + SVG stroke/scale | Screen-reader step announcements |
| `/developers` Eval & MCP Tabs | Minimal underline tabs + syntax-styled JSON viewer | Custom accessible tabs (`role="tablist"`) | Keyboard arrow nav |

---

## 5. Responsive, Accessibility & Performance Checklist (Enforced in Phase 8)
- Breakpoints verified: `375px` (mobile), `768px` (tablet), `1280px` (desktop), `1440px+` (wide).
- Zero horizontal scroll on mobile; touch targets ≥ 44×44px.
- Dietary and allergen indicators use **text + shape/icon + color** (never color alone).
- Skip-to-content link, single `<h1>` per page, semantic `<main>`, `<nav>`, `<article>`, `<aside>`, `<footer>`.
- All images carry meaningful `alt` text (decorative images `alt=""`).
- Every form control has an explicit `<label>` and inline error association (`aria-describedby`, `aria-invalid`).
- No `prefers-reduced-motion` bypasses; no autoplaying heavy videos.
