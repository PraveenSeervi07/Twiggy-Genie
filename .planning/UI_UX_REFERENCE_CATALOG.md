# Twiggy Genie — UI/UX Reference Catalog & 17-Effect Decisions

**Design System:** FOOD DNA (Personal Food Intelligence)  
**Note on Verification:** Platform homepages below are referenced as conceptual inspiration sources only. No copyrighted assets or third-party templates were copied; all implemented effects are built cleanly in native React 19, Tailwind CSS 4, and inline SVG with zero new dependencies.

## Reference Platforms
- **MotionSites AI:** https://www.motionsites.ai/ (editorial pacing, scroll storytelling inspiration)
- **K2 Design Lab:** https://k2-web.com/design-lab (Blueprint Reveal, Page Road concepts)
- **React Bits:** https://www.reactbits.dev/ (lightweight React interaction patterns)
- **21st.dev:** https://21st.dev/ (accordion, stepper, and editorial card patterns)

## All 17 Effects — Decision Matrix

| # | Effect | Reference Source | Best Location | Implementation Approach | Deps | Perf Cost | A11y Concerns | Decision |
|---|---|---|---|---|---|---|---|---|
| 1 | Liquid Distortion | K2 Design Lab | Hero backdrop | SVG `feTurbulence` / WebGL | 0–1 | High | Edge blurring | **Reject** |
| 2 | Venom Button | 21st.dev / Web Effects | Primary CTA | SVG gooey filter | 0 | Medium | Blurs sharp typography | **Reject** |
| 3 | Spiral Gallery | MotionSites AI | `/discover` strip | Scroll-linked transform | 0 | Medium | Scroll-jacking risk | **Defer** |
| 4 | Particle Portrait | React Bits | None | Canvas particles | 1 | High | Zero food meaning | **Reject** |
| 5 | Image Accordion | 21st.dev / MotionSites AI | `/` 6-city showcase (`CityAccordion`) | Pure CSS flex-grow + Tailwind | **0** | Very Low | Keyboard focus & mobile stack | **Implement** |
| 6 | ASCII Animation | React Bits | `/developers` MCP preview | Text frame loop | 0 | Low | Needs `aria-hidden` | **Defer** |
| 7 | 3D Parallax | Custom / Web Effects | `/` Hero (`Culinary3DShowcase`) | CSS `perspective(1200px)` tilt | **0** | Low | Reduced-motion guard | **Implemented (Stage 1/8)** |
| 8 | Dither Explosion | Web Effects | None | Shader/canvas | 1 | High | Visual noise | **Reject** |
| 9 | Particle Scatter | React Bits | None | Canvas particles | 1 | High | Motion sensitivity | **Reject** |
| 10 | Blueprint Reveal | K2 Design Lab | `IngredientIntelligencePanel` | CSS hairline grid + staged reveal | **0** | Very Low | Reduced-motion & focus | **Implement** |
| 11 | Gravity Page | Web Effects | None | Physics engine | 1 | High | Breaks layout & a11y | **Reject** |
| 12 | Exploded View | Custom / R3F + GSAP | Dish ingredient breakdown | R3F + ScrollTrigger | 2+ | High | Requires 2D fallback | **Defer (Stage 3)** |
| 13 | Jelly Scroll | Web Effects | None | Scroll-velocity skew | 0 | Medium | Vestibular trigger | **Reject** |
| 14 | Page Road | K2 Design Lab | `/orders/[id]` (`OrderJourneyRoad`) | Inline SVG path + milestones | **0** | Very Low | Reduced-motion static state | **Implement** |
| 15 | Flavor Spin | MotionSites AI | Filter experiment | Radial wheel | 0 | Low | Slower than chips on kbd/mobile | **Reject** |
| 16 | Photo Tunnel | Web Effects | None | WebGL corridor | 1 | High | Disorienting | **Reject** |
| 17 | Letter Portal | K2 Design Lab | Hero intro | Clip-path typography | 0 | Medium | Hurts LCP | **Reject** |
