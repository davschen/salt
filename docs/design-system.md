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

## Atoms (set up first)
All five are defined as tokens in the Tailwind config, with light and dark values where
relevant. Screens and components use tokens only: no raw hex colors, pixel sizes, font
names or shadow values anywhere else.

1. **Typography:** font families, a named type scale (for example display, title, heading,
   body, caption, label) with size, line height, weight and letter spacing.
2. **Color:** brand palette plus semantic roles (background, surface, text, muted text,
   primary, accent, border, success, warning, danger, overlay for text on video).
3. **Radius:** a small named scale (for example sm, md, lg, full).
4. **Spacing:** one base unit and a named scale built from it.
5. **Shadow:** a few named elevation levels (for example sm, md, lg), tuned so they look
   the same on iOS, Android and the web.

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
1. Brand basics with the owner: color palette, typography, overall feel.
2. Initialize the Expo app with NativeWind and React Native Reusables' theming setup.
3. Define the five atoms as tokens, with dark mode.
4. Add a simple in-app gallery screen showing the atoms (type scale, colors, radii, spacing,
   shadows), and later each promoted component, for review on a phone.
