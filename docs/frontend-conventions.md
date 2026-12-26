# Frontend conventions

How the Expo app's code is organized, so every screen is built the same way. The owner
settled these on 2026-12-11. Visual rules live in `design-system.md`; the structure is drawn in
`diagrams/frontend-architecture.md`.

## Folders
```
src/
  app/                 routes only (Expo Router). Each file is a few lines that render a feature screen.
    (tabs)/_layout.tsx   Tabs with our own floating pill tab bar
    (tabs)/index.tsx     Home
    (tabs)/saves.tsx     empty state for now
    (tabs)/profile.tsx   empty state for now
    create/...           recipe creation flow
  ui/                  the design library (see below)
  features/
    home/              screens, parts, hooks and logic that belong to Home
    create/            the same for recipe creation, plus its draft store
  data/                the data layer: typed functions and TanStack Query hooks
  lib/                 small app-wide helpers that are not UI (formatting, dates)
```
- A feature may import from `ui`, `data` and `lib`, never from another feature. Something two
  features need moves to `ui` (if it's UI, by the rule of two) or `lib`.
- Route files hold no UI of their own.

## The design library (`src/ui`)
- Built so it can become its own package later: it exports everything from `src/ui/index.ts`,
  and code outside imports only `@/ui`, never a file inside it.
- It never imports from `app`, `features`, `data` or `lib`. Its only inputs are its own
  tokens (`src/ui/tokens.css`, imported by `src/global.css`), fonts and the libraries it
  declares. A lint rule enforces this.
- Inside: `tokens.css`, `primitives/` (Text, Icon, Button, IconButton, Badge, Avatar,
  Sheet, Divider...), and `index.ts`. Each component has typed variants (for example
  `<Button size="sm" variant="secondary">`) built only from tokens.
- `Icon` accepts only sizes 16, 20, 24 and 28 (design system section 11).
- Components join the library by the rule of two (design-system.md) and get a registry row.
  First-time parts stay in their feature.

## Data
- Screens never touch sample data or Supabase directly. They call hooks from `src/data`
  (`useFeed()`, `useCooks(recipeId)`), which wrap TanStack Query around typed functions
  (`getFeed()`, `getCooks()`).
- Until the backend exists those functions return typed sample data with a short delay.
  When Supabase arrives, only the functions' insides change.
- Shared types (Recipe, Creator, Cook) live in `src/data/types.ts`.

## State
- Server data: TanStack Query's cache.
- The recipe being created: one small Zustand store in `src/features/create/draft-store.ts`,
  used only by that feature.
- Everything else: local component state.

## Sheets, tabs, video
- Bottom sheets: one shared `Sheet` in the library, built on React Native's `Modal` and
  `Animated` (no sheet library: `@gorhom/bottom-sheet` 5.2 didn't open with Reanimated 4.7),
  with the prototype's grab handle, scrim and drag-down to close.
- Tab bar: Expo Router's headless tabs (`expo-router/ui`: Tabs, TabSlot, TabList,
  TabTrigger) with our own floating pill. (The JS `Tabs` navigator rendered nothing on web.)
  The TabList must be a direct child of Tabs.
- Video: `expo-video`. Picking videos: `expo-image-picker`. Both run in Expo Go.
- Screens over video wrap themselves in `OnVideo` (Uniwind's ScopedTheme, dark).
- Animated views carry only motion (transform, opacity); put classes on plain Views inside.
- The web preview bundles all routes up front (`scripts/build-preview.sh` turns off web async
  routes for its export only), because lazy chunks break under the preview's subfolder.

## Naming
- In every sentence, and for VoiceOver, it's "Salt" with a capital S. Only the logo is lowercase; so are the ingredient, addresses and names in code.
- Files and folders in kebab-case (`recipe-card.tsx`), components in PascalCase
  (`RecipeCard`), named exports only, one component per file. Hooks start with `use`.

## Checks before every commit
- `npx tsc --noEmit` with strict TypeScript.
- ESLint (Expo's config plus our rules) and Prettier.
- Token rule: lint fails on raw colors, pixel sizes, font names or shadows in UI code.
- Jest tests for pure logic (chapter splitting, servings scaling, counts and times). No
  snapshot tests.
