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

Updated 2026-12-12 to the approved Editorial Light-Dark + Pink Accent architecture (`REDESIGN_PLAN_HYDROGEN.md`).

## Overview

High-contrast Editorial Light-Dark polarity: starts on warm daylight cream (`#F7F6F3`) with a sticky dark capsule nav, centered cutout portrait (`img/nawat-cutout.webp`) over a ghosted `NAWAT` watermark, and 4 fanned dark capability cards, then transitions into a rounded-top deep obsidian showcase (`#0B0C10`) housing filterable shipped apps, the interactive Project Z architecture circuit, and a 12-tile engineering toolkit drop, before closing with a WCAG-verified Pink-Rose CTA banner (`#D91E73` to `#881337`) and light editorial watermark footer (`#F1F0EC`).

## Signature interactions

- **Floating Capsule Nav:** Centered sticky `#141518` pill bar with reserved-bold ghost overlays (zero CLS on hover), Pink `Let's Connect ↗` pill, and mobile drawer (`<= 900px`) with `overscroll-behavior: contain`.
- **Daylight Hero & Proof Strip:** Cutout portrait with soft rose-neutral radial aura and drop-shadow over `NAWAT` watermark, pulsing Co-op 2027 radar badge, and 6 clickable measured proof chips with `tabular-nums` count-up.
- **4 Fanned Capability Cards:** Tilted `-4deg`, `-1.2deg`, `+1.2deg`, `+4deg` on desktop (`@media (hover: hover)` straightens upright on hover) with concentric inline-SVG optical-art emblems and 4 saturated bottom strips (`Full-Stack Web Apps`, `Applied AI & Search`, `Backend & Systems`, `Testing & Evals`).
- **Shipped & Measured (`#work`):** Pink-accented category filter pills (`All`, `Flagship & AI`, `FinTech & OCR`, `Side Project`), 2 full-width flagship cards (`MorPlan`, `PingKhana`), and 2-column showcase grid (`ProofMyCV`, `HarnKan`, `SlipJot`, `BMI Print`). Preserves all 5× 16s `.mp4` hover previews, media switchers, and spring-animated `<dialog id="viewer">` lightbox (keyboard arrow nav + `Esc`).
- **Project Z Circuit (`#project-z`):** Real FastAPI/Redis/Firestore/Gemini PCB SVG (`u1`–`u8`, `t-*`) with glowing Pink pulses across 5 request flows.
- **Engineering Toolkit (`#toolkit`):** 12 white polaroid sticker tiles dropping via `IntersectionObserver` into organic tilted resting angles (`-8deg` to `+9deg`); static under `prefers-reduced-motion: reduce`. Commented-out `CERTIFICATIONS_SLOT` preserved until badges are earned.
- **Contact & Footer:** Pink-Rose gradient banner with live Chiang Mai GMT+7 clock and `Copy Email` live-region feedback, followed by a 3-column light footer with bottom `NAWAT` watermark.

## Rules

- Zero-build static HTML/CSS/JS; self-hosted `Plus Jakarta Sans` and `JetBrains Mono` (`fonts/`).
- Only real numbers from each project's own eval or test output; honest status lines on every app.
- No custom JS cursor, no `#bg-canvas` particle field, no phone number, no unearned certifications, never claim "hand-built".
- All `:hover` rules guarded inside `@media (hover: hover)`; `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, and `>= 44px` tap targets enforced.
