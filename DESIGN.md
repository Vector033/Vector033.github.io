---
name: Nawat Wattanawong Portfolio
description: Editorial Light-Dark portfolio with signature pink accent; warm daylight hero and fanned capability cards transition into deep obsidian showcase, Project Z circuit, and toolkit drop, closing with a pink-rose CTA banner and light watermark footer.
colors:
  bg-light: "#F7F6F3"
  bg-footer: "#F1F0EC"
  ink-light: "#141518"
  ink-light-2: "#525866"
  bg-dark: "#0B0C10"
  surface-dark: "#141720"
  surface-dark-2: "#1B1F2B"
  ink-dark: "#F4F5F7"
  ink-dark-2: "#A1A8B3"
  accent: "#EC4899"
  accent-hi: "#F472B6"
  accent-deep: "#BE185D"
  line-light: "rgba(20, 21, 24, 0.11)"
  line-dark: "rgba(255, 255, 255, 0.11)"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 4.8vw, 3.6rem)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  reading:
    fontFamily: "JetBrains Mono, ui-monospace, Consolas, monospace"
    fontSize: "clamp(1.38rem, 2.2vw, 1.9rem)"
    fontWeight: 600
    fontFeature: "tnum"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, Consolas, monospace"
    fontSize: "0.8rem"
    fontWeight: 500
rounded:
  card: "24px"
  media: "12px"
  capability: "20px"
  sticker: "18px"
  pill: "999px"
spacing:
  gutter: "clamp(16px, 4vw, 48px)"
  step: "clamp(56px, 7vw, 96px)"
---

# Design System: Nawat Wattanawong Portfolio

Updated 2026-12-13 to the Portfolio V2 3×2 Compact Studio Grid + Liquid Glass Case-Study Modal (`PORTFOLIO_V2_PLAN_HYDROGEN.md`).

## Overview

High-contrast Editorial Light-Dark polarity: starts on warm daylight cream (`#F7F6F3`) with a sticky dark capsule nav, centered cutout portrait (`img/nawat-cutout.webp`) over a ghosted `NAWAT` watermark, and 4 fanned dark capability cards, then transitions into a rounded-top deep obsidian showcase (`#0B0C10`) housing a compact 3×2 Studio Grid (`#work`) paired with a Liquid Glass split-pane case-study modal (`<dialog id="case-modal">`), the interactive Project Z architecture circuit, and a 12-tile engineering toolkit drop, before closing with a WCAG-verified Pink-Rose CTA banner (`#D91E73` to `#881337`) and light editorial watermark footer (`#F1F0EC`).

## Signature interactions

- **Floating Capsule Nav:** Centered sticky `#141518` pill bar with reserved-bold ghost overlays (zero CLS on hover), Pink `Let's Connect ↗` pill, and mobile drawer (`<= 900px`) with `overscroll-behavior: contain`.
- **Daylight Hero & Proof Strip:** Cutout portrait with soft rose-neutral radial aura and drop-shadow over `NAWAT` watermark, pulsing Co-op 2027 radar badge, and 6 clickable measured proof chips with `tabular-nums` count-up (the 5 solo project chips open `#case-modal` directly; `Project Z` scrolls to `#project-z`).
- **4 Fanned Capability Cards:** Tilted `-4deg`, `-1.2deg`, `+1.2deg`, `+4deg` on desktop (`@media (hover: hover)` straightens upright on hover) with concentric inline-SVG optical-art emblems and 4 saturated bottom strips (`Full-Stack Web Apps`, `Applied AI & Search`, `Backend & Systems`, `Testing & Evals`).
- **Shipped & Measured (`#work`):** Pink-accented category filter pills (`All (6)`, `Flagship & AI`, `FinTech & OCR`, `Side Project`) above a compact 3×2 desktop `.studio-grid` (`2×3` tablet, `1×6` mobile). Each Liquid Glass `.project-tile.tilt` displays only the 16:10 refreshed WebP thumbnail + hover 16s `.mp4` preview (`DEMO · 0:16`), `FLAGSHIP` badge on MorPlan & PingKhana, project title, 1 micro proof pill, and `View case study ↗` cue.
- **Liquid Glass Case-Study Modal (`<dialog id="case-modal">`):** Spring zoom-in (`scale(0.96) translateY(10px)` -> `scale(1)`, `280ms var(--spring)`), directional Prev/Next project slides, keyboard arrow/`Esc` support with focus restoration, `?project=<id>` deep-link support, centered media stage (16s video with sound, screenshot pill switcher, zoom toggle, zero-drift centering on single-image `BMI Print`), and independent scrollable detail pane.
- **Project Z Circuit (`#project-z`):** Real FastAPI/Redis/Firestore/Gemini PCB SVG (`u1`–`u8`, `t-*`) with glowing Pink pulses across 5 request flows.
- **Engineering Toolkit (`#toolkit`):** 12 white polaroid sticker tiles dropping via `IntersectionObserver` into organic tilted resting angles (`-8deg` to `+9deg`); static under `prefers-reduced-motion: reduce`. Commented-out `CERTIFICATIONS_SLOT` preserved until badges are earned.
- **Contact & Footer:** Pink-Rose gradient banner with live Chiang Mai GMT+7 clock and `Copy Email` live-region feedback, followed by a 3-column light footer with bottom `NAWAT` watermark.

## Rules

- Zero-build static HTML/CSS/JS; self-hosted `Plus Jakarta Sans` and `JetBrains Mono` (`fonts/`).
- Only real numbers from each project's own eval or test output; honest status lines on every app.
- No custom JS cursor, no `#bg-canvas` particle field, no phone number, no unearned certifications, never claim "hand-built".
- All `:hover` rules guarded inside `@media (hover: hover)`; `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, and `>= 44px` tap targets enforced.
