# Design system

Status: **not set up yet. Do this before building feature screens.**
Library: **React Native Reusables, styled with Uniwind** (Tailwind v4 for React Native). Uniwind replaced NativeWind at setup because it supports Tailwind v4 and the current Expo SDK; Reusables supports both.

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

## Library: React Native Reusables + Uniwind (Tailwind)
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
Bold and editorial: near-white or soft charcoal dark (following the device), one red that pops,
tightly tracked Manrope headlines, Inter body, pill buttons, soft corners elsewhere.
The food videos supply most of the color; chili red is the single signature accent.

## Light and dark mode
Salt supports both a light theme (barely off-white) and a dark theme (true dark).

**Who controls it**
- Setting lives in **Profile > Settings > Appearance** with three options:
  **System** (default), **Light**, **Dark**.
- **System** follows the phone's setting and switches live when the phone switches.
- The choice is saved on the device (local storage) and applied before the first screen
  renders, so there's no flash of the wrong theme on launch.
- app.json sets `"userInterfaceStyle": "automatic"` so native elements (keyboard, status bar,
  system sheets) match.
- Web follows the browser's `prefers-color-scheme` unless the signed-in user chose Light or
  Dark.

**How the design system supports it**
- Every color is a **semantic token** with two values, light and dark, defined in
  `src/global.css` under `@layer theme { :root { @variant light {...} @variant dark {...} } }`.
  Tailwind classes come from the names (`--color-background` is `bg-background`).
- The appearance setting (`src/lib/appearance.ts`) switches the active set with Uniwind's
  `setTheme('system' | 'light' | 'dark')` and saves the choice on the device. Nothing else in
  the app knows which theme is on.
- Components and screens use semantic classes only and never write `dark:` color variants
  or raw colors, so every new screen supports both themes automatically.
- Changing a color means editing its two values in `global.css`, nothing else.
- Shadow tokens are variables too, and resolve to none in dark mode.
- Every screen is reviewed in both themes before it's considered done.

## Atoms (set up first)
The five atoms are typography, color, radius, spacing and shadow; control sizing and the
optical padding rule sit on top of them.
All of these are defined as tokens. Screens and components use tokens only: no raw hex colors,
pixel sizes, font names or shadow values anywhere else.

### 1. Typography
- **Headlines: Manrope** (Google Fonts, `@expo-google-fonts/manrope`), weights 600 and 700,
  with very tight tracking: letters almost touch at large sizes.
- **Body and UI text: Inter** (`@expo-google-fonts/inter`), weights 400, 500, 600, also
  tightly tracked, a little less than headlines so long text and text over video stay readable.

React Native's letterSpacing is in points, so tracking is stored per style in points
(percent of size for reference).

| Token | Font | Size / line height | Weight | Tracking |
|---|---|---|---|---|
| display | Manrope | 40 / 40 | 700 | -3.2 (-8%) |
| title | Manrope | 30 / 32 | 700 | -2.1 (-7%) |
| heading | Manrope | 22 / 25 | 600 | -1.32 (-6%) |
| subheading | Manrope | 18 / 22 | 600 | -0.9 (-5%) |
| body | Inter | 16 / 22 | 400 | -0.48 (-3%) |
| body-strong | Inter | 16 / 22 | 600 | -0.48 (-3%) |
| label | Inter | 14 / 18 | 600 | -0.28 (-2%) |
| caption | Inter | 13 / 17 | 400 | -0.13 (-1%) |
| button | Inter | per control size (body or label) | 500 | same as body / label |

Buttons and other calls to action use the `button` style (Inter Medium 500), lighter than
body-strong, so CTAs feel calm rather than heavy.

Check on a real phone during setup; headline tracking may be tightened further.

### 2. Color
Semantic tokens; contrast checked against WCAG AA (4.5:1 for normal text).

| Token | Light | Dark | Use |
|---|---|---|---|
| background | #FCFCFB | #121212 | App background (barely off-white / soft charcoal) |
| surface | #FFFFFF | #1C1C1C | Cards, sheets |
| surface-sunken | #F4F4F3 | #181818 | Inputs, grouped sections |
| border | #EBEBEA | #2A2A2A | Dividers, outlines |
| secondary | #EDEDEB | #262626 | Secondary button fill: subtle but clearly visible on background (canvas only, not yet in the app) |
| text | #0A0A0A | #FAFAFA | Primary text |
| text-muted | #525252 | #D4D4D4 | Secondary text |
| text-subtle | #737373 | #A3A3A3 | Captions, metadata (4.6:1 / 7.9:1) |
| accent | #E5132B | #E5132B | Chili red: primary buttons, lock badge fill |
| accent-pressed | #B80F22 | #B80F22 | Pressed state |
| on-accent | #FFFFFF | #FFFFFF | Text on chili red (4.7:1) |
| accent-text | #E5132B | #FF5C6B | Red text and links (4.6:1 / 6.6:1) |
| success | #15803D | #4ADE80 | Confirmations |
| warning | #B45309 | #FBBF24 | Warnings |
| danger | #B91C1C | #F87171 | Errors |
| overlay | rgba(10,10,10,0.55) | rgba(10,10,10,0.55) | Scrim behind text on video |
| on-overlay | #FFFFFF | #FFFFFF | Text on video |

Because the accent is red, destructive actions (delete, cancel subscription) use an outlined
or text button in `danger`, never a filled red pill, so they can't be confused with Subscribe.

### 3. Radius
| Token | Value | Use |
|---|---|---|
| sm | 8 | Badges, small chips |
| md | 14 | Inputs |
| lg | 20 | Cards, recipe tiles |
| xl | 28 | Sheets (top corners), modals |
| full | 9999 | **All buttons (pills)**, avatars, tags |

### 4. Spacing
Base unit **4**. Scale: 0, 1 (4), 2 (8), 3 (12), 4 (16), 5 (20), 6 (24), 8 (32), 10 (40),
12 (48), 16 (64). Default screen padding: 4 (16). Default gap between cards: 3 (12).

### 5. Shadow (depth only)
**No drop shadows by default.** A shadow means "this is floating above other content", so
it's used only for real layers: bottom sheets, modals, menus and popovers, toasts. Cards,
tiles, buttons, badges and inputs are flat; they separate from the background with surface
color and, in light mode, a 1px `border`.

| Token | Use | Light mode | Dark mode |
|---|---|---|---|
| float | Menus, popovers, toasts | 0 4 16 rgba(10,10,10,0.10) | none |
| overlay | Bottom sheets, modals | 0 -8 32 rgba(10,10,10,0.14) | none |

In dark mode, layers are shown with a lighter surface and a border instead of shadows.

### 6. Control sizing
Heights are fixed tokens so controls line up across screens.

| Token | Height | Horizontal padding | Text style | Shape |
|---|---|---|---|---|
| badge | 26 | 10 | label at 12 / 16, weight 600 | pill |
| button-sm | 36 | 14 | label size, button weight | pill |
| button-md | 48 | 20 | body size, button weight | pill |
| button-lg | 56 | 24 | body size, button weight | pill |
| input | 48 | 14 | body | radius md |

### 7. Optical padding with icons
An icon's drawn shape sits inside an invisible box with built-in empty space, so the side of
a component with an icon looks more padded than the side with text. Rule: **the visible gap
from the component's edge to its content must be the same pixel value on both sides**, and
the same as the icon-less version.

- Measure padding to the icon's **visible glyph**, not its bounding box.
- So the icon side's padding = the normal horizontal padding minus the icon's built-in inset.
  Our icons (Lucide, the set React Native Reusables uses) are drawn on a 24-unit grid with a
  2-unit inset, so inset = icon size × 2/24 (16px icon: about 1.5px; 20px icon: about 2px).
- Example, button-md (padding 20) with a 16px leading icon: left padding about 18.7, right padding 20.
- Build this into the shared padding logic of any component that takes an icon, so no screen
  ever hand-tunes it.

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
2. Done: Expo app (SDK 58) with Uniwind; atoms defined as tokens in `src/global.css`.
3. Done: light and dark, with the Appearance setting saved on device.
4. Done (first pass, under review): a temporary atoms screen showing the atoms (type scale, colors, radii, spacing,
   shadows), and later each promoted component, for review on a phone.
