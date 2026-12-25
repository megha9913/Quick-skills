---
name: "QuickSkill Design System"
description: "A sophisticated dark-mode SaaS and student-community design system built around deep charcoal surfaces, vibrant royal purple, and high-contrast neutrals for peer-to-peer skill exchange."
---

## Overview

QuickSkill is a free, peer-to-peer skill exchange platform built for college and university students. The interface balances the clarity and trustworthiness of a modern dark-mode SaaS workspace with the warmth and approachability of a campus learning community.

- **Brand Personality:** Approachable, organized, collaborative, and trustworthy.
- **Target Audience:** University and college students looking to teach skills they know and learn new skills from peers without money or commercial barriers.
- **Design Style:** Modern Dark SaaS minimalism—generous whitespace, layered charcoal panels (`#202024`) over a deep `#121212` canvas and `#18181B` navigation rail, subtle `#35353B` borders, and purposeful purple accents.
- **Do's and Don'ts:**
  - **Do** use `#7C3AED` (`primary`) for primary action buttons, active highlights, and outgoing chat bubbles, `#A78BFA` (`primary-accent`) for text links and light purple accents, and `#2E1065` (`secondary` / `primary-container`) for soft dark-violet skill chips and active nav pills.
  - **Do** keep layouts spacious, scannable, and free of commercial or pricing elements (no course prices, subscriptions, or paid tutor badges).
  - **Don't** use heavy gradients, neon glow effects, glassmorphism (`backdrop-blur`), or overcrowded multi-row card grids.

## Colors

The dark-mode palette pairs **Royal Purple** (`#7C3AED`, hover `#6D28D9`, light accent `#A78BFA`) with layered charcoal surfaces (`#121212` app canvas, `#18181B` sidebar & header, `#202024` cards & panels, `#27272A` inputs & secondary surfaces), `#35353B` hairline dividers, `#F5F5F5` primary text, and `#A1A1AA` secondary text.

- **Primary (`#7C3AED`):** Drives primary CTAs, active indicators, and outgoing user messages.
- **Primary Accent (`#A78BFA`):** Drives text links, inline highlights, and light purple accents on dark surfaces.
- **Secondary (`#2E1065`):** Provides deep violet containers with `#DDD6FE` text for skill chips, active nav pills, and callout badges.
- **Surfaces & Neutrals:** `#121212` (`surface-subtle`) workspace canvas, `#18181B` (`surface-nav`) sidebar and top bar, `#202024` (`surface`) cards, and `#27272A` (`surface-container`) inputs and secondary surfaces.
- **Semantic Status:** Green, amber, red, and warm yellow (`#FACC15` for star ratings) tokens are reserved strictly for exchange statuses, online indicators, and peer ratings.

```yaml
colors:
  primary: "#7C3AED"
  on-primary: "#FFFFFF"
  primary-hover: "#6D28D9"
  on-primary-hover: "#FFFFFF"
  primary-accent: "#A78BFA"
  on-primary-accent: "#121212"
  primary-container: "#2E1065"
  on-primary-container: "#DDD6FE"
  secondary: "#2E1065"
  on-secondary: "#DDD6FE"
  surface: "#202024"
  on-surface: "#F5F5F5"
  surface-nav: "#18181B"
  on-surface-nav: "#F5F5F5"
  surface-subtle: "#121212"
  on-surface-subtle: "#F5F5F5"
  surface-container: "#27272A"
  on-surface-container: "#F5F5F5"
  on-surface-variant: "#A1A1AA"
  outline: "#A1A1AA"
  outline-variant: "#35353B"
  star: "#FACC15"
  on-star: "#121212"
  success: "#22C55E"
  on-success: "#052E16"
  success-container: "#052E16"
  on-success-container: "#86EFAC"
  warning: "#F59E0B"
  on-warning: "#451A03"
  warning-container: "#451A03"
  on-warning-container: "#FCD34D"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#450A0A"
  on-error-container: "#FCA5A5"
```

## Typography

QuickSkill pairs **Poppins** for geometric, friendly headlines with **Inter** for crisp, high-legibility UI copy, metadata, and form controls, plus **JetBrains Mono** for tabular timestamps and match percentages.

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Poppins"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Poppins"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Poppins"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Poppins"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Poppins"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **Persistent Sidebar + Fluid Workspace** layout on desktop (`lg:` and above, `256px` fixed sidebar, max `1280px` content container) that collapses into a top header with a slide-over navigation drawer on tablet and mobile viewports. Spacing follows a strict **4px / 8px grid**.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through **surface contrast** (white `#FFFFFF` cards resting on a `#F8FAFC` subtle grey canvas) combined with **hairline borders** (`1px solid #E2E8F0`) and **soft ambient shadows** (`0 1px 3px rgba(30, 25, 40, 0.05)` at rest, `0 8px 20px rgba(124, 58, 237, 0.08)` on interactive hover). Never pair heavy drop shadows with thick borders.

## Shapes

Corners are friendly and modern without feeling toy-like: cards use `16px` (`lg`), buttons and inputs use `10px` (`DEFAULT` / `md`), and skill tags, status pills, and avatars use `9999px` (`full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, responsive, and understated. Color, border, and shadow transitions on buttons, cards, and navigation links run in `150ms` with `ease-out`. Drawers, modals, and dropdowns enter in `200ms` with a decelerating curve. Nothing bounces or loops decoratively.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Encouraging, clear, and peer-to-peer—like a helpful classmate, never transactional or corporate.
- **Capitalisation:** Sentence case for headings, labels, and navigation items; Title Case for proper nouns (student names, universities, and skill names like `UI/UX Design`, `Python`, `Public Speaking`).
- **Terminology:** Always use **"Exchange"** (not "Purchase", "Order", or "Booking"), **"Teaching"** and **"Learning"** (not "Selling" or "Buying"), and **"Match"** for compatible peers.
- **Button Labels:** Action-oriented verb phrases (`Send Exchange Request`, `Accept Exchange`, `Schedule Session`, `Message Peer`).
- **Empty & Error States:** Helpful, plain-spoken copy with a single clear next step (e.g., *"No pending requests yet. Explore students to find your next skill partner."*).
- **Numbers & Dates:** Use `tabular-nums` for match percentages (`94% Match`), counts, and timestamps (`10:30 AM`, `Dec 14`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
