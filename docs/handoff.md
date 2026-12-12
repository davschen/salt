# Handoff: state of salt (2026-12-12)

For a new Claude session picking up this project. Read `CLAUDE.md` first (standing rules), then
this file, then `docs/README.md` for the rest. The owner works from their phone and is a designer:
iterate together, give choices, and don't ask about git housekeeping.

## What salt is
A "Substack for recipe creators": video recipes split into chapters, creators set their own
subscription price, salt keeps 10%. Freemium for viewers. Brief: `docs/product-brief.md`.

## Where things are
- App: Expo SDK 58, Expo Router, Uniwind. Conventions: `docs/frontend-conventions.md`.
  - `src/ui/`: the design library (tokens in `src/ui/tokens.css`).
  - `src/features/`: `shell` (pill tabs), `home`, `create`.
  - `src/data/`: typed data functions on sample data (Supabase later).
- Prototypes (web artifacts; the files here are their source, republish with publish_files):
  - `prototypes/home/index.html`: artifact 992f559a-4264-43ad-9158-7782a1648276
  - `prototypes/recipe-creation/index.html`: artifact b71ab4c3-628d-4714-9b67-5a3098532111
  - `prototypes/recipe-view/index.html`: artifact 937b1fda-4192-4e6a-bc7c-44883d161310
- Design canvas source: `design-canvas/` (artifact 02d56054-7f12-4377-b6ae-656c49b7fad4, Design
  type; boards listed in `canvas.json`; `Logo-claw.dc.html` has the final mark and wordmark).
- Wordmark generator: `scripts/wordmark.py` (fontTools + shapely; joins smoothed, "l" foot
  aligned, tilted salt-cube full stop). It writes `/tmp/wordmark.svgpath` and `/tmp/wordmark.vb`.
- Progress: `docs/mvp-progress.md` → `scripts/progress-json.py` → dashboard artifact
  a1cc5c8e-70a9-4746-bb25-c0fdd5caea4a (upload the JSON, point dataset `datasets/progress` at it).

## Current state (updated 2026-12-12)
- Every MVP screen is built (merged to main): Home, recipe player with
  paywall, recipe and comments sheets, subscribe, cook mode, creator page, search, Saves, Profile,
  sign-in, and recipe creation. Tests: `npm run check` (210) and `npm run test:e2e` (32 visual).
  Design rules from the first design review are in `design-system.md` section 13.
- Backend (branch `feature/backend`): Supabase schema and access rules in `supabase/migrations`
  (intro chapter free; other steps need a free recipe, ownership or a subscription; counters by
  triggers). Demo content from `src/data/sample.ts` via `scripts/seed-sql.ts`; remove before launch
  with `delete from public.profiles where demo;`. The app reads Supabase through
  `src/data/source.ts` (sample data in tests, e2e and the web preview via `EXPO_PUBLIC_DATA=sample`).
  Email-code sign-in (the owner edits the Magic link and Confirm signup templates to show
  `{{ .Token }}`). `subscribe` edge function = pretend checkout; `PAYMENTS=stripe` turns it off.
  Videos are on Mux (`video` function: the app PUTs the file to a Mux direct-upload URL, `attach`
  links the asset; `play` returns signed links, intro-only via `asset_end_time` when locked). The old
  `videos` storage bucket is unused.
- Stripe (sandbox acct_1UlsDNRpdo8KFZms): functions `subscribe` (Checkout, destination charge,
  10% fee; free sample if no STRIPE_SECRET_KEY), `stripe-webhook` (endpoint we_1UlwBLRpdo8KFZmsWyRtEoQJ),
  `payouts` (Express account + hosted onboarding), `back` (returns to the app). Secrets
  STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are set by the owner. Not yet: customer portal
  (card updates), refunds UI.
- Next: a real email sender and domain before launch; welcome screen build after the owner's review.
- This session's shell can't reach *.supabase.co; use the Supabase connector for SQL and deploys.
- Supabase project ref: `ljgnbqcrkiwjvvelshoc`. The Supabase MCP server is configured in `.mcp.json`
  (each person authenticates it with `/mcp` in a terminal session); in the Claude app, use the
  Supabase connector.

### Earlier state
- `main`: design library, code checks (`npm run check`: typecheck, ESLint with the token rule
  and import boundaries, Prettier, Jest), frontend conventions.
- `feature/app-shell` (NOT merged; waiting for the owner's "ship it" after checking Expo Go):
  - pill tab shell (headless tabs) with Saves and Profile placeholders
  - Home feed: sticky "Salt picks" / "New on salt", recipe cards, who-cooked-it sheet, end block
  - New recipe: camera roll (+ opens the picker) → chapters (split, describe, intro checkbox,
    Next disabled with reasons) → details (title, description, serves, free or paid, payouts
    stub, publish into the sample feed)
  - Not yet: per-step ingredients, real camera-roll grid, swipe from Home, search, real video.
  - Unverified on a real phone: real video picking and playback, keyboard in compose, filmstrip
    scrubbing, glass blur.

## Design decisions to keep (all in `docs/design-system.md`)
- Icons: four sizes 16/20/24/28, stroke 1.5 on a 24 grid so it scales.
- Glass fills on media: light (Paid, Pick, volume button) and dark (Free). Badges 30px; the
  glass icon button is 30px to match.
- Sticky category bands and the "Make the next one" block sit on the surface fill.
- Disabled rule, required-field asterisks, full-width dividers (one inset exception), pills.
- Realistic early-days numbers in all sample data.

## Recent business notes (from the chat, not yet in docs)
- Launch costs about $55–70/month (Supabase Pro $25, Expo Starter $19, Mux near zero early,
  Apple $99/yr, Google $25 once).
- Card fees (2.9% + 30¢) are ~8% of a $6 subscription: creators must carry them (Stripe Connect
  with Stripe-set pricing), or salt loses money in every scenario.
- Video delivery to free viewers is the biggest cost at scale; cap or shape free viewing.
- GTM: hand-recruit 20–50 food creators first with a founding no-fee deal; video plus cook mode is
  the wedge; Salt picks is the network effect.

## Open questions for the owner
- Ship `feature/app-shell` after checking it in Expo Go.
- Icon button standard (plain on solid backgrounds, filled on video) not yet confirmed.
- Whether to add a 40px display icon size (for big empty-state icons like the gallery "+").
- Paid badge is light glass and Free dark glass; the owner may flip Paid to dark.
