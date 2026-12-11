# Design system

Status: **not set up yet. Do this before building feature screens.**
Library: **React Native Reusables + NativeWind** (decided December 2026).

## Why first
Every screen (recipe page, creator page, cook mode, saves) reuses the same buttons, cards,
sheets, grids and type. Building those once, from shared tokens, keeps the app consistent
and makes UI tasks small and mechanical, so more of them can go to DeepSeek.

## Requirements for salt
- **Universal:** iOS, Android and web from the same components. The web matters because
  creator and recipe pages must be indexable by search engines.
- **Modern look, but ours:** a distinctive food brand, not a generic template.
- **Agent-friendly:** conventions AI coding agents know well, with source code in our repo.
- **Expo Router and the new React Native architecture** supported.

## Library: React Native Reusables + NativeWind (Tailwind)
- shadcn/ui's approach brought to React Native: components are copied into our repo, so we
  own and restyle them instead of fighting a black-box library.
- Universal: components work on Android, iOS and the web.
- Accessible by default: built on RN Primitives (a React Native port of Radix UI).
- Styled with Tailwind classes via NativeWind, and shadcn conventions are widely known by
  AI models, which helps both Claude and DeepSeek.

Supporting pieces: Reanimated and Gesture Handler for motion, @gorhom/bottom-sheet for the
recipe swipe-up sheet and comments sheet, expo-video for playback.

## Alternatives considered
- **HeroUI Native:** the most polished components out of the box, on Tailwind v4 via Uniwind.
  But it's mobile-only; the web uses a separate HeroUI React package with a different styling
  engine, so salt's web pages would need a second set of components.
- **gluestack-ui:** free copy-in components on NativeWind with web support and an MCP server.
  A close second; less of a de facto standard than shadcn's conventions.
- **Tamagui:** one design system for web and native with a performance compiler, at the cost
  of more configuration and build complexity. Revisit only if performance becomes a problem.
- **React Native Paper:** Material Design look; doesn't fit a custom food brand.

## Note
Salt's signature screens (full-screen video, swipe-up sheet, step player, step marker) are
custom regardless of library. The design system supplies the tokens and building blocks
they're made from.

## Brand direction
Warm and editorial, monochrome plus one accent, modern sans type, soft corners.
Warm paper-and-ink neutrals let the food videos supply most of the color; paprika is the
single signature accent.

## Atoms (set up first)
All five are defined as tokens in the Tailwind config, with light and dark values where
relevant. Screens and components use tokens only: no raw hex colors, pixel sizes, font
names or shadow values anywhere else.

### 1. Typography
Font: **DM Sans** throughout (Google Fonts, via `@expo-google-fonts/dm-sans`), weights 400,
500, 600, 700. **Tight tracking:** at display sizes letters almost touch; tracking eases off
as text gets smaller so body and captions stay readable (including over video).

React Native's letterSpacing is in points, so tracking is stored per style in points
(percent of size shown for reference).

| Token | Size / line height | Weight | Tracking |
|---|---|---|---|
| display | 40 / 42 | 700 | -2.4 (-6%) |
| title | 30 / 33 | 700 | -1.5 (-5%) |
| heading | 22 / 26 | 600 | -0.9 (-4%) |
| subheading | 18 / 23 | 600 | -0.54 (-3%) |
| body | 16 / 23 | 400 | -0.32 (-2%) |
| body-strong | 16 / 23 | 600 | -0.32 (-2%) |
| label | 14 / 18 | 600 | -0.14 (-1%) |
| caption | 13 / 17 | 400 | -0.07 (-0.5%) |

Check the tracking on a real phone during setup and adjust if any size feels cramped.

### 2. Color
Semantic tokens. Contrast ratios checked against WCAG AA (4.5:1 for normal text).

| Token | Light | Dark | Use |
|---|---|---|---|
| background | #FAF8F5 | #0C0A09 | App background (warm paper / warm ink) |
| surface | #FFFFFF | #1C1917 | Cards, sheets |
| surface-sunken | #F3F0EB | #141210 | Inputs, grouped sections |
| border | #E7E5E4 | #292524 | Dividers, outlines |
| text | #1C1917 | #FAF8F5 | Primary text (16.5:1 / 18.6:1) |
| text-muted | #57534E | #D6D3D1 | Secondary text (7.2:1 / 13.3:1) |
| text-subtle | #78716C | #A8A29E | Captions, metadata (4.5:1 / 7.8:1) |
| accent | #C2410C | #C2410C | Paprika: primary buttons, lock badge fill |
| accent-pressed | #9A3412 | #9A3412 | Pressed state |
| on-accent | #FFFFFF | #FFFFFF | Text on paprika (5.2:1) |
| accent-text | #C2410C | #FB923C | Paprika text and links (4.9:1 / 8.7:1) |
| success | #15803D | #4ADE80 | Confirmations |
| warning | #B45309 | #FBBF24 | Warnings |
| danger | #B91C1C | #F87171 | Errors, destructive actions |
| overlay | rgba(12,10,9,0.55) | rgba(12,10,9,0.55) | Scrim behind text on video |
| on-overlay | #FFFFFF | #FFFFFF | Text on video |

Don't use paprika for large text on dark backgrounds (3.8:1); use accent-text there.

### 3. Radius (soft)
| Token | Value | Use |
|---|---|---|
| sm | 8 | Badges, small chips |
| md | 14 | Buttons, inputs |
| lg | 20 | Cards, recipe tiles |
| xl | 28 | Sheets (top corners), modals |
| full | 9999 | Avatars, pills |

### 4. Spacing
Base unit **4**. Scale: 0, 1 (4), 2 (8), 3 (12), 4 (16), 5 (20), 6 (24), 8 (32), 10 (40),
12 (48), 16 (64). Default screen padding: 4 (16). Default gap between cards: 3 (12).

### 5. Shadow
Warm-tinted (shadow color #1C1917), soft and low. Uses React Native's `boxShadow` style so
iOS, Android and the web match.

| Token | Value (light mode) |
|---|---|
| sm | 0 1 2 rgba(28,25,23,0.06) |
| md | 0 4 12 rgba(28,25,23,0.08) |
| lg | 0 12 32 rgba(28,25,23,0.12) |

In dark mode, shadows barely show; express elevation with surface color and border instead
(shadow tokens resolve to none in dark mode).

## Components: the rule of two
- **No component is added up front.** Components join the design system only when needed.
- **Used once:** it stays inside the feature that uses it, built from atoms only.
- **Used twice or more:** promote it into the design system (`components/ui/`), make both
  places use the shared version, and list it below.
- When promoting, generalize only as much as the real uses need. No speculative props.
- React Native Reusables components are added through its CLI only when the rule of two
  calls for them, then restyled with our tokens.

## Component registry
| Component | Added | First used in |
|---|---|---|
| (none yet) | | |

## Setup plan (when we start)
1. Brand basics: done (see Brand direction and Atoms).
2. Initialize the Expo app with NativeWind and React Native Reusables' theming setup.
3. Define the five atoms as tokens, with dark mode.
4. Add a simple in-app gallery screen showing the atoms (type scale, colors, radii, spacing,
   shadows), and later each promoted component, for review on a phone.
