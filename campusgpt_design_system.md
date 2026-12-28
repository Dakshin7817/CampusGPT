---
name: "CampusGPT Academic SaaS"
description: "A clean, trustworthy, modern SaaS design system for CampusGPT — combining deep academic navy, soft blue and purple AI accents, crisp light-gray surfaces, and Inter typography."
---

## Overview

CampusGPT is an intelligent university assistant platform designed for students, faculty, and university administrators. The visual language balances **academic authority** (deep navy blue, structured tables, clear typographic hierarchy) with **modern AI intelligence** (crisp white elevated cards on soft light-gray surfaces, subtle blue-to-purple accent moments, and calm conversational clarity).

The design style is **Corporate / Modern SaaS**: minimal, high-clarity, generous breathing room, zero visual clutter, and accessible contrast across every dashboard, data table, and chat interface.

## Colors

The palette anchors on **Deep Navy (`#0F2942`)** for primary brand authority, navigation active states, and primary actions, paired with **Soft Blue (`#2563EB`)** and **Academic Purple (`#6D28D9`)** accents for AI intelligence cues, active indicators, and subtle gradients. Surfaces step cleanly from `#F8FAFC` (canvas) to `#FFFFFF` (cards) and `#F1F5F9` (secondary containers).

```yaml
colors:
  light:
    primary: "#0F2942"
    on-primary: "#FFFFFF"
    primary-container: "#E0E7FF"
    on-primary-container: "#0F2942"
    secondary: "#2563EB"
    on-secondary: "#FFFFFF"
    secondary-container: "#DBEAFE"
    on-secondary-container: "#1E3A8A"
    tertiary: "#6D28D9"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#EDE9FE"
    on-tertiary-container: "#4C1D95"
    background: "#F8FAFC"
    on-background: "#0F172A"
    surface: "#F8FAFC"
    surface-dim: "#E2E8F0"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F5F9"
    surface-container: "#E2E8F0"
    surface-container-high: "#CBD5E1"
    on-surface: "#0F172A"
    surface-variant: "#F1F5F9"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E8F0"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#93C5FD"
    success: "#047857"
    on-success: "#FFFFFF"
    success-container: "#D1FAE5"
    on-success-container: "#064E3B"
    warning: "#B45309"
    on-warning: "#FFFFFF"
    warning-container: "#FEF3C7"
    on-warning-container: "#78350F"
    error: "#B91C1C"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
```

## Typography

**Inter** is used across both display/headline and body roles for maximum legibility in dense academic schedules, chat threads, and analytics dashboards. **Red Hat Mono** is used for course codes, document IDs, timestamps, and tabular data identifiers.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-md-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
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
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **Fluid Responsive Grid** with a persistent 256px left sidebar on desktop (`lg:` and above) that collapses into a slide-over drawer on tablet and mobile. Content areas use a 12-column CSS grid with `24px` (`gutter-lg`) gaps on desktop and `16px` (`gutter-md`) on mobile. A strict `4px` / `8px` spacing rhythm governs internal component padding and section spacing.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through **tonal surface contrast** (`#F8FAFC` page canvas with `#FFFFFF` cards) paired with **crisp 1px hairline borders (`outline-variant: #E2E8F0`)** and **subtle ambient shadows** (`shadow-sm` on cards, `shadow-md` on dropdowns and modals). Avoid heavy drop shadows or glassmorphic blur clutter.

## Shapes

Cards, inputs, and primary interactive elements use approachable, modern SaaS corner radii: `8px` (`DEFAULT`) for inputs and buttons, `12px` (`md`) for standard cards and modals, `16px` (`lg`) for feature hero panels and chat containers, and `9999px` (`full`) for status pills and user avatars.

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

Transitions are crisp, responsive, and understated (`150ms` ease-out for hover states and button feedback, `220ms` cubic-bezier for drawers and modal entrances). Respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and colors.

```yaml
motion:
  state-change:
    duration: 150ms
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

- **Tone of voice:** Helpful, intelligent, trustworthy, and academic. Avoid hype or slang; speak clearly to students, faculty, and administrators.
- **Capitalisation:** Sentence case for headings, labels, buttons, and navigation items.
- **Terminology:** Consistently use "CampusGPT", "Knowledge Base", "Academic Calendar", "Timetable", and "Document Center".
- **Demo clarity:** Clearly label sample metrics and prototype interactions as Demo Data / Interactive Prototype where appropriate so evaluators understand what is simulated vs. live.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
