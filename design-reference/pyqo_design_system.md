---
name: "PYQO — Electric Obsidian Fintech"
description: "Minimalist Web3 AI financial assistant system pairing electric purple accents with crisp white light surfaces and deep navy dark surfaces."
---

## Overview

PYQO is a minimalist, high-trust Web3 financial assistant designed for users who delegate shopping, USDC payments, and portfolio management to an AI agent without surrendering custody or spending control. The visual language balances institutional clarity with quiet technical precision: generous whitespace, crisp typographic hierarchy, tabular numerals, and electric purple accents reserved for primary actions, active navigation, and AI agent cues. Both light mode (crisp white and cool slate) and dark mode (deep navy surfaces, never pure black) are first-class citizens, supporting seamless switching on both 430px mobile and 1440px desktop viewports.

## Colors

Electric purple anchors primary actions and AI-assisted flows, while cool slate-white surfaces (light mode) and deep navy tiers (dark mode) establish calm, scannable hierarchy. Semantic green and amber/red hues are reserved strictly for transaction status, portfolio delta, and programmable safeguard alerts.

- **Primary:** Electric purple for primary CTAs, active tabs, and Dot AI highlights.
- **Surfaces:** Pure white and cool slate in light mode; deep navy (`#031427` to `#1B2B3F`) in dark mode.
- **Status:** Semantic success, warning, and error tokens used strictly for approval states, deltas, and emergency pause controls.

```yaml
colors:
  electric-purple: "#7C3AED"
  dark-navy: "#070B1A"
  light:
    primary: "#6D28D9"
    on-primary: "#FFFFFF"
    primary-container: "#7C3AED"
    on-primary-container: "#FFFFFF"
    secondary: "#525B7A"
    on-secondary: "#FFFFFF"
    secondary-container: "#F6F7FB"
    on-secondary-container: "#0B1021"
    tertiary: "#7C3AED"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#EDE9FE"
    on-tertiary-container: "#4C1D95"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#991B1B"
    background: "#FFFFFF"
    on-background: "#0B1021"
    surface: "#FFFFFF"
    surface-dim: "#F6F7FB"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F7FB"
    surface-container: "#ECEFF7"
    surface-container-high: "#E4E8F2"
    surface-container-highest: "#D8DFEE"
    on-surface: "#0B1021"
    surface-variant: "#F6F7FB"
    on-surface-variant: "#525B7A"
    outline: "#525B7A"
    outline-variant: "#E4E8F2"
    inverse-surface: "#0E152E"
    inverse-on-surface: "#F5F7FF"
    inverse-primary: "#8B5CF6"
    success: "#047857"
    on-success: "#FFFFFF"
    success-container: "#D1FAE5"
    on-success-container: "#065F46"
    warning: "#D97706"
    on-warning: "#0B1021"
    warning-container: "#FEF3C7"
    on-warning-container: "#92400E"
  dark:
    primary: "#8B5CF6"
    on-primary: "#070B1A"
    primary-container: "#7C3AED"
    on-primary-container: "#FFFFFF"
    secondary: "#9AA5C7"
    on-secondary: "#070B1A"
    secondary-container: "#151F42"
    on-secondary-container: "#F5F7FF"
    tertiary: "#A78BFA"
    on-tertiary: "#070B1A"
    tertiary-container: "#2E1065"
    on-tertiary-container: "#EDE9FE"
    error: "#F87171"
    on-error: "#070B1A"
    error-container: "#7F1D1D"
    on-error-container: "#FEE2E2"
    background: "#070B1A"
    on-background: "#F5F7FF"
    surface: "#070B1A"
    surface-dim: "#070B1A"
    surface-bright: "#151F42"
    surface-container-lowest: "#070B1A"
    surface-container-low: "#0E152E"
    surface-container: "#151F42"
    surface-container-high: "#1C2852"
    surface-container-highest: "#222F5C"
    on-surface: "#F5F7FF"
    surface-variant: "#151F42"
    on-surface-variant: "#9AA5C7"
    outline: "#9AA5C7"
    outline-variant: "#222F5C"
    inverse-surface: "#F6F7FB"
    inverse-on-surface: "#0B1021"
    inverse-primary: "#7C3AED"
    success: "#34D399"
    on-success: "#070B1A"
    success-container: "#064E3B"
    on-success-container: "#A7F3D0"
    warning: "#FBBF24"
    on-warning: "#070B1A"
    warning-container: "#78350F"
    on-warning-container: "#FDE68A"
```

## Typography

**Plus Jakarta Sans** drives all UI headings, balances, navigation, and body copy with crisp geometric clarity. **JetBrains Mono** renders USDC amounts, wallet addresses, transaction hashes, and APY figures with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.4px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile screens target a **430px** fluid single-column layout with a fixed bottom navigation bar and `16px` horizontal page padding. Desktop screens target a **1440px** layout with a fixed `240px` left sidebar navigation and a `1200px` max-width fluid workspace (`24px` gutters, `24px` card padding). A strict `4px` spacing grid governs all internal padding and gaps.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-mobile: 16px
  page-desktop: 32px
```

## Elevation & Depth

PYQO uses **tonal surface layering** paired with **1px low-contrast outline borders** (`outline-variant`) rather than heavy drop shadows. In light mode, cards sit on `surface-container-lowest` (`#FFFFFF`) over `surface` (`#F8F9FF`); in dark mode, cards step upward from `surface` (`#031427`) to `surface-container-low` (`#0B1C30`) and `surface-container` (`#102034`). Modals and sticky navigation bars use crisp tonal separation without `backdrop-blur` glassmorphism.

## Shapes

Clean geometric rounding creates an approachable yet disciplined fintech feel: `16px` (`lg`) for primary cards and panels, `12px` (`md`) for nested items and input fields, `8px` (`DEFAULT`) for compact badges, and `9999px` (`full`) for primary pill buttons, status chips, and circular quick-action buttons.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. Interactive button presses, tab switches, and theme toggles settle within `120ms`. Drawers, modals, and approval sheets decelerate smoothly over `220ms` (`cubic-bezier(0.2, 0, 0, 1)`). Only `transform`, `opacity`, and color properties animate; layout properties never animate, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, transparent, and precise. Never hype crypto returns or use vague AI buzzwords.
- **Capitalisation:** Sentence case for headings, buttons, and labels (`Approve $142.00`, `Pause AI Agent`).
- **Terminology:** Always use **USDC** for stablecoin balances, **Dot AI** for the assistant, **PYQO Key** for wallet & programmable safeguards, and **Demo Data** badge for simulated balances and receipts.
- **Button labels:** Verb-first action labels (`Deposit USDC`, `Review 2 Approvals`, `Approve & Pay`).
- **Numbers & dates:** Currency formatted with two decimals and `tabular-nums` (`$12,480.50 USDC`), addresses truncated (`0x71C...9A4F`), and timestamps clear (`Dec 26, 11:42 AM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
