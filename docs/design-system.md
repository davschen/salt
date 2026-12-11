# Design system

Status: **not set up yet. Do this before building feature screens.**
Library choice: recommended below, pending the owner's decision.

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

## Recommendation: React Native Reusables + NativeWind (Tailwind)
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

## Setup plan (when we start)
1. Brand basics with the owner: name styling, color palette, typography, tone.
2. Define tokens (color, type scale, spacing, radius) in Tailwind config, with dark mode.
3. Add base components: Button, Text, Card, Avatar, Badge (lock), Sheet, Grid, Input, Tabs,
   Toast, Skeleton.
4. A simple in-app gallery screen showing every component, for review on a phone.
5. Rule for agents: feature screens use design-system components and tokens only, with no
   one-off colors or sizes.
