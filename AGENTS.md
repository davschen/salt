# salt: guide for coding agents

salt is a "Substack for recipe creators": a freemium, video-first iPhone and Android app where
creators post recipe videos split into chapters, set their own subscription price, and salt keeps
10%. This file is the single starting point for any agent (Claude, Codex, Grok, Cursor, OpenCode...).
`CLAUDE.md` adds only what is specific to Claude's app.

## Are you a task worker?

If you were started by the `deepseek` GitHub workflow with a task in `.oc/task.md`, you are a
**task worker**. Follow only these rules, then stop reading:

- Do exactly the task in `.oc/task.md`. Do not refactor, rename or reformat unrelated code.
- If the task names files, touch only those. Add no dependencies unless told to.
- UI uses design-system tokens only (no raw colours, sizes, fonts or shadows); reuse `@/ui`
  components; never add components to the design system unless told to.
- Never commit secrets, API keys or `.env` files.
- Run what the task says to run (usually `npm run check`). If something is unclear or impossible,
  make the smallest reasonable change and explain the problem at the end of your output.

Everyone else is a **lead agent**: read on.

## Start here (lead agents)

1. Read `docs/handoff.md`: where things stand, what was done last, what's open.
2. Read `docs/mvp-progress.md`: the progress tracker (source of truth until launch).
3. Skim `docs/README.md` for the other docs, and read the ones your task touches
   (`docs/design-system.md` for any UI, `docs/frontend-conventions.md` for any app code).
4. Run `npm ci` and `npm run check` to confirm a green start.
5. Before you tell the owner anything is done, go through "Definition of done" below.

## The owner and how to work with them

- The owner (David, GitHub `davschen`) is a designer and works **only from their phone**. They
  can't run commands, open a terminal or read diffs comfortably. Never send them to GitHub for
  routine work; do git yourself.
- Design decisions are theirs. Propose options, don't invent visual decisions. Ask only when a
  decision is genuinely theirs; otherwise choose sensibly and say what you chose.
- Work screen by screen and feature by feature, in small increments. Show a first pass, let the
  owner refine, then continue. Never one-shot a large feature.
- Keep replies short and phone-readable: what changed, what to check, one question if needed.
- Lean: "the best part is no part". No speculative code, components or dependencies.
- Don't block for long periods polling CI; check results between other work.
- Security: never ask for API keys, passwords or card details in chat. Secrets are entered by
  the owner in Supabase or GitHub settings. Stripe stays in sandbox until an agent recommends
  going live and the owner agrees.

## Stack

| Part           | What                                                                                           | Where                                                        |
| -------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| App            | Expo SDK 58, Expo Router, React Native, TypeScript                                             | `src/`                                                       |
| Styling        | Uniwind (Tailwind v4 for RN), tokens in CSS                                                    | `src/ui/tokens.css`, `src/global.css`                        |
| State and data | TanStack Query, Zustand                                                                        | `src/data/`                                                  |
| Backend        | Supabase (Postgres with row-level security, auth by email code, Edge Functions in Deno)        | `supabase/`, project ref `ljgnbqcrkiwjvvelshoc`              |
| Video          | Mux: direct uploads, signed playback, intro-only previews                                      | `supabase/functions/video`                                   |
| Payments       | Stripe Connect (sandbox): hosted Checkout, destination charges with a 10% fee, Express payouts | `supabase/functions/{subscribe,stripe-webhook,payouts,back}` |
| Email          | Resend, from hello@cookwithsalt.com: codes through Supabase SMTP, the rest from our functions  | Supabase settings, `FROM` in `_shared/notify.ts`             |
| Builds         | EAS (Expo project `@davchen/salt`, id `9f296385-78cf-439c-a86a-9789d71b8449`)                  | `eas.json`, `app.json`                                       |

## Commands

```bash
npm ci                         # install
npm run check                  # typecheck + lint + prettier + database + jest: run before every commit
npm run test:db                # migrations and supabase/tests in a local database (3 seconds)
npx tsc --noEmit               # typecheck only
npx jest src/features/<name>   # one feature's tests
npm run test:e2e               # web export with sample data + Playwright visual checks (light and dark)
EXPO_PUBLIC_DATA=sample npx expo start --web   # run the app locally on sample data
EXPO_OFFLINE=1 npx expo install <pkg>          # add a package (Expo-compatible version)
python3 scripts/progress-json.py               # tracker as JSON (feeds the owner's dashboard)
```

`EXPO_PUBLIC_DATA=sample` switches the data layer to in-memory sample data (tests, e2e and web
previews use it). Without it the app talks to Supabase.

## Repo map

```
src/app/            routes only (Expo Router); each file renders a feature screen
src/features/<x>/   screens, parts and logic for one feature (home, create, recipe, calendar, profile...)
src/ui/             the design library, imported only as `@/ui`; never imports app code
src/data/           data layer: types, Supabase calls (remote.ts), sample data, Query hooks, `me` store
src/lib/            small app-wide helpers (chapters, appearance, native headers, save flow)
supabase/           migrations (timestamped SQL) and Edge Functions; config.toml
web/                cookwithsalt.com: the Cloudflare Worker that passes on the `page` function's answers
test/               Jest setup and helpers (render, a11y); tests sit next to the code they test
e2e/                Playwright visual checks against the web export
.maestro/           native iOS screenshot flow (run by the ios-screens workflow)
prototypes/<x>/     clickable HTML prototypes, one per feature (open index.html in a browser)
design-canvas/      the design canvas source (HTML artboards; canvas.json lists them)
docs/               product, design system, conventions, tracker, handoff, diagrams, legal drafts
scripts/            preview build, progress JSON, seed SQL, wordmark generator
.github/workflows/  CI: check, eas-update, ios-screens, deepseek, supabase-deploy, branch-cleanup
```

Rules that lint enforces: a feature never imports another feature (shared code goes to `@/lib`
or `@/ui`); UI uses token classes only; React Compiler rules (no ref reads during render, no
mutating state).

## How a change ships

1. **Branch.** Product work happens on `feature/<area>` (currently `feature/backend`, which
   holds everything since the last merge). Small delegated tasks use `oc/<name>` (below).
2. **Code and test.** Follow `docs/frontend-conventions.md` and `docs/design-system.md`. Add or
   update tests next to the code. `npm run check` must pass.
3. **Push.** Every push to `main` or `feature/**` runs:
   - `eas-update`: publishes the app to Expo (channel `preview`). The owner opens it in Expo Go:
     `exp://u.expo.dev/9f296385-78cf-439c-a86a-9789d71b8449?runtime-version=exposdk:58.0.0&channel-name=preview`.
     Result: `git fetch origin ci/eas-update-log && git show FETCH_HEAD:meta.json`.
   - `supabase-deploy` (only when `supabase/**` changed): applies new migrations and deploys all
     Edge Functions. Result: branch `ci/supabase-deploy-log` (`meta.json`, `deploy.log`).
   - `ios-screens` (only when the commit message contains `[shots]`): builds for the iPhone
     simulator, runs `.maestro/screens.yaml` in light and dark, pushes PNGs to branch
     `ci/ios-screens` (`<sha7>/light|dark/*.png`, `latest.json`). About 10 to 15 runs a month
     fit the free tiers, so use it for UI changes. Add new screens to the Maestro flow.
4. **Wait for Expo, then report.** Never say a change is live until `eas-update` has published
   _your_ commit: `meta.json` must show `"status": "success"` and a `"commit"` that is yours or has yours
   in it (`git merge-base --is-ancestor <yours> <that one>`). One publish runs at a time and always
   finishes; the newest push goes next, so with several agents pushing it can take two rounds.
   `failure`: read `update.log` on the same branch and fix it. A run takes about 3 to 6 minutes;
   do other work meanwhile instead of sleeping. Then report in a few lines: what changed, what to
   check on the phone, and say it's live in Expo Go.
5. **Merge to main only with the owner's approval** ("ship it") for anything they can see.
   Squash-merge. Pure hygiene (config, tooling, docs) can merge without asking.

### Small changes: the fast lane (owner, 2026-12-22: "can we speed this up?")

For tweaks to screens that exist (spacing, copy, a moved button, an animation), aim for about 10
minutes from message to live:

1. Make every tweak in the message in one pass. Run `npx tsc --noEmit`, `npx eslint` and the Jest
   tests of the feature you touched, not the whole suite.
2. One web export, one Playwright run of that screen's test, one look at the screenshots.
3. Push. The `check` workflow runs everything on a clean machine while Expo publishes.
4. As soon as `eas-update` has your commit, tell the owner. Fix flaky tests, tooling and other
   things they can't see after that, never before.

Not for money, sign-in, user data, migrations, server functions or shared `@/ui` parts used all
over: those get the full run below.

### Definition of done (every change, every agent)

- [ ] **High craft** (owner, 2026-12-26): anything a person sees or touches feels instant, moves as one, never jumps or flashes, and sits on the design system to the pixel. Look at it running, on the smallest and the largest screen. What isn't perfect, you say so.
- [ ] `npm run check` passes; UI changes also looked at in light and dark (Playwright screenshots
      of the web export, or `[shots]` for native).
- [ ] Only what was asked changed (see "When there's no prototype" below).
- [ ] `docs/mvp-progress.md` row updated and `docs/handoff.md` updated (current state, a dated
      line in "Session log", open questions) **in the same commit** as the work.
- [ ] Pushed, and the workflows for your commit succeeded: `eas-update` always;
      `supabase-deploy` if `supabase/` changed; `ios-screens` if you used `[shots]`.
- [ ] Only now: tell the owner, short, with what to check.

### Several agents, one repo

- **Claim before you start.** Read `docs/claims.md`; if your area is free, add your line, commit
  only that file, push it, then begin. Remove your line when you finish. Never work in an area
  someone else has claimed; tell the owner instead.
- One lead agent per branch at a time, except the two builders below. Before you start and before every push,
  `git fetch origin <branch>` and rebase onto it; never force-push a shared branch.
- If someone else's newest commit fails `npm run check`, tell the owner rather than silently
  rewriting their work, unless the owner asked you to take over.
- Any other agent working in parallel uses its own branch (`feature/<area>-<agent>`, for example
  `feature/saves-grok`) and the owner merges when both are done.

### Two builders (owner, 2026-12-23)

Two Claude chats build at the same time. The **backend builder** follows `docs/tasks/backend.md`, the
**frontend builder** `docs/tasks/frontend.md`. `docs/claims.md` says who owns which files.

- **Both work on `feature/backend`.** Every push to a feature branch publishes to the owner's phone and
  deploys all server functions, so two branches would keep undoing each other's work there.
- **Small commits, pushed often.** Before each push: fetch, rebase, `npm run check`. Never leave the branch
  broken for the other.
- **Need something from the other side?** Add it to the other's task file, at the top if you're waiting for
  it, and carry on with your next task meanwhile. A line or two that's urgent you can change yourself: say so
  in the commit message.
- **When a feature needs both,** the backend builder puts the types and a sample-data version in `src/data`
  first, so the screen never waits for the server.
- In `docs/handoff.md` and `docs/mvp-progress.md`, change only your own lines, so rebasing stays easy.

**Your task file is your standing order from the owner.** You don't need a new message for each task.
The owner gives all feedback and preferences to a third Claude chat, the **planner**, which keeps both task
files. They come to your chat only to answer something you asked.

- Pull and read it again each time you finish a task, and start the next one.
- When it's empty, or everything left waits for the owner or the other builder, say so in one line. Then, if
  you can schedule a message to yourself, check again in an hour and do nothing if nothing changed. **Hours:
  every day from 10 am to 2:30 am in Chicago** (8 am to 12:30 am Pacific; the owner, 2026-12-24). Your last
  check is at 2:30 am, and the next at 10 am. An older reminder of your own that says 10 pm Pacific is out of date:
  these hours count, so write them in the next one. Keep one reminder at a time, and
  don't make it need the owner's computer: it would wait for as long as that sleeps.
- When something is ready to try, or you need a decision, ask the owner in your chat in one short message and
  add the same line to "For the owner" in `docs/handoff.md`, so the planner sees it. Take it out once settled,
  and write down what they decided.
- **Keep the owner's board current** ("Salt builders", details in `CLAUDE.md`): when you start a task, when you
  finish one, and when something waits for the owner or no longer does. It's how the owner sees what you're
  doing, so do it before the work, not after.
- **The owner approves things by ticking them off on the board** (2026-12-23). How to read the ticks is in `CLAUDE.md`.
- **"Done" on the board means it's on the owner's phone.** Add it only once `eas-update` has published your commit (or
  `supabase-deploy`, for server work). Until then leave it under `now`, with the note "Going to your phone". Add a `waiting` line when
  there's something to try. (The owner, 2026-12-23: things marked done weren't in Expo yet.)
- **Guess well, ship, let the owner test** (owner, 2026-12-23). Take your best reading of a bug or an idea, build it, push it
  and say what to try. `npm run check` stays. Scored test runs of the splitter are for choosing a model or when the owner
  asks: otherwise a quick look at two or three videos is enough, a few minutes at most.
- **The owner approves every word the AI is told** (the splitter's rules and what its answer asks for). Nothing is added or changed there before they've said yes to the exact words, through the planner.
  If the agreed words don't do it: a check in code is fine, more words wait for the owner.
- **The iPhone simulator is for bugs, not for everything** (owner, 2026-12-23: "be considerate when you test… you should just test for things you need to"). Use it when something
  only happens on a phone and can't be seen in the code or on the web: a hang, a crash, a native part that misbehaves. One flow that does that one thing, once before and once after the fix.
  **It runs beside the work, never before it** (owner, 2026-12-24): finished work goes to their iPhone once `npm run check` and a look in the browser are fine, and the board says it hasn't been seen on an iPhone. A run that has waited 10 minutes for a Mac: go on without it (`macos-15-intel` is often free). Something breaks on their phone: put the last good version back first, then fix.
  Everything else goes to the owner to try, as now. (`.github/workflows/feed.yml` on the branch `try/feed`: Expo Go on a GitHub Mac, no Expo build needed. Copy it for another bug; `docs/handoff.md`
  says how far it gets.)
- It never allows more than this file does: merging to `main`, spending money, going live with Stripe and
  sending email to real people still need the owner's yes in your own chat.

Every push also runs the `check` workflow (`npm run check` on a clean machine). Its result is
on branch `ci/check-log` as `<branch with / as ->.json` and `.log`. A push that changes `src/` also runs the
visual tests in light (`e2e`): `<branch>-e2e.json` and `.log`, 5 to 10 minutes. Red counts the same. A red check on your commit
means you're not done. Pushes that change only docs or Markdown don't publish to Expo, so for
those there is no Expo run to wait for.

Agents can't read GitHub Actions logs directly; every workflow writes its result to a `ci/*`
branch. A shallow clone has no remote-tracking refs, so use `git fetch origin <branch>` then
`FETCH_HEAD`.

Branch cleanup: the `branch-cleanup` workflow deletes merged branches and finished `oc/`
branches. Don't delete remote branches any other way.

## Delegating easy work to DeepSeek (any lead agent can)

A cheap model (DeepSeek V4 Flash via OpenCode) runs in GitHub Actions. Use it for mechanical
work: 1 to 3 files with a clear outcome, copy changes, styling tweaks, tests for existing code,
config, lint fixes. Keep hard work yourself: architecture, data models, auth, payments, payouts,
security, anything with money or user data, unknown bugs, multi-file changes, design judgement,
or a task DeepSeek already failed once.

1. Branch `oc/<short-name>` from the branch the work belongs on (usually the current feature branch).
2. Write `.oc/task.md`: line 1 is a short title; then exact files, the result, what not to touch,
   and the commands to run. UI tasks must repeat the tokens-only rule. Be specific.
3. Commit only that file and push. The `deepseek` workflow commits the result back in 2 to 10
   minutes as `DeepSeek: <title>` (or `DeepSeek: FAILED`; read `.oc/log.txt` on the branch).
4. Review the diff, fix small mistakes, bring the result into your branch, run `npm run check`.

## Browser-only work (Muse)

Tasks that need a website rather than code (store consoles, dashboards, account settings) go to
the owner's browser agent, Muse. **The planner writes them**; builders put what they need on the
board. Two ways:

- A code block labelled "Muse task" that the owner pastes: exactly what to do, what not to touch,
  what to report back. Always this way for anything that makes something public.
- An issue in the private repo `davschen/salt-inbox` titled `Muse: …`. Muse looks every hour from
  9 am to 11 pm Pacific, asks the owner first, and answers `DONE` or `STUCK`. Never in this repo:
  it's public.

Never passwords, sign-in codes, keys, payments, buying, deleting or accepting terms through Muse;
the owner does those himself. Check what Muse reports: it has read an old copy of a page before.

## Design process

- Design iterates in HTML first, app second. Each feature has a clickable prototype in
  `prototypes/<feature>/index.html` (phone-size, light and dark, fake data). Change the
  prototype with the owner, then port one approved screen at a time to the app.
- Visual atoms live on the design canvas (`design-canvas/`, `Main.dc.html` with a `dark` prop).
  When synced, values go into `src/ui/tokens.css` and `docs/design-system.md`.
- In Claude's app, prototypes and the canvas are published as live artifacts (see `CLAUDE.md`).
  Other agents: edit the HTML in the repo, then show the owner screenshots (Playwright, Chrome)
  or push and point them to Expo Go for app changes.
- **When there's no prototype.** For a request like "fix the gap" or "make the button
  destructive", change exactly that and nothing else. When the request needs UI nobody has
  designed yet (a new screen, a new state, a new component), don't invent it in the app: show the
  owner a quick mock (update or add a prototype, or screenshots of two or three options) and
  build only what they pick. If a choice is small and reversible, pick sensibly, build it, and
  name the choice in your report so the owner can change it.
- After designing screens, run design reviews (visual, product, accessibility) and address them.
- Every UI change is checked in light and dark mode.

## Design system essentials (full rules: `docs/design-system.md`)

- Tokens only: no raw colours, sizes, fonts, radii or shadows in components.
- Type: Instrument Serif caps for display and title (wordmark is lowercase); Inter for the rest.
  Variants: display, title, heading, subheading, stat, body, label, caption, badge.
- Buttons are pills. Variants: primary, secondary, tertiary (no fill or border: the way past a question, like Skip), danger
  (secondary pill with a danger label). No dashed or dotted borders.
- Every fill has a `subtle` and a `strong` border token; CTAs carry their fill's subtle border.
- Dividers run full width, but not between options in one group, nor between the rows of a sheet (`subtle`, 20 in from both sides).
- Disabled: same shape, `secondary` fill, `text-subtle` label, never lowered opacity; tapping says
  what's missing.
- Shadows only on real layers (sheets, menus, toasts).
- Rule of two: a component moves into `src/ui` the second time it's needed, and is added to the
  registry in `docs/design-system.md`.
- iPhone's parts move you around and interrupt you (back, close, menus, sheets, switches, alerts); salt's are the content (pill
  buttons, tabs, like, save, + and −, toasts). The table is in `docs/design-system.md`, "iPhone's or salt's".
- Navigation is native: system stack headers and back buttons (`src/lib/native-header.ts`),
  native search field, native sheets (`Sheet` in `@/ui` wraps `@expo/ui` BottomSheet), native
  menus on iOS (`Menu` in `@/ui`); never a round back button. The main pages are a swipeable
  pager (`expo-router/js-top-tabs`, `src/features/shell/swipe-tabs.tsx`: gallery | Home | Calendar |
  Profile) with our floating bar on Apple's Liquid Glass (`glass-tab-bar.tsx`, expo-glass-effect).
- Over video, use the `OnVideo` scope (always-dark tokens).

## App code gotchas

- On native, `className` works only on React Native core components. Third-party components ignore
  it unless wrapped with Uniwind's `withUniwind`. The web preview hides this; check native.
- `aspect-ratio` on a `Pressable` is ignored natively: size an inner View.
- `KeyboardAvoidingView` with `behavior="padding"` overwrites its own `paddingBottom`.
- Expo Go runs only Expo's bundled native modules. A library with custom native code needs a
  development build: tell the owner before adding one.
- Bugs that only show on a phone: the app records errors (and a few info notes) with
  `logEvent(kind, area, message, detail)` from `@/data` into `public.client_logs`, for signed-in
  people. Read them with SQL (Supabase connector or CLI), newest first. Add a `logEvent` where a
  device-only failure could hide; never log personal data.
- A field in capitals uses the `font-display-caps` font, never `uppercase` (lint fails): on iOS that rewrites
  what's typed. Text you can't edit keeps `uppercase`.
- Every `Host` from `@expo/ui/swift-ui` takes `ignoreSafeArea="all"`, or iOS moves what's in it down when the
  screen comes back; give it a fixed size where you know it.
- Code that runs on the UI thread (`scheduleOnUI`, `useAnimatedStyle`, reactions, gestures, a `withTiming` callback) may only call functions
  that say `'worklet'`. A plain one ends the app on a phone, and works in the browser and Jest, which have one thread. So tap new code of that
  kind on the simulator (a `try/` branch) before it goes to the owner's phone (2026-12-25).
- Tests: `test/setup.ts` mocks lucide icons and draws a screen's own `<Stack.Screen options>`
  inline (headerRight, search field) because native headers don't render in Jest.

## Backend

- **A setting that isn't in the repo doesn't exist** (owner, 2026-12-26). Changed one in a dashboard (Supabase, Stripe,
  Mux, Resend, Cloudflare)? Write it into `docs/settings.md` or the config file it names, the same day. Secrets by name only.
- Migrations: `supabase/migrations/<timestamp>_<name>.sql`, timestamps matching the remote history.
  Add a new file with a later timestamp; never edit an applied one. Row-level security on every
  table; private helpers in the `private` schema. This project doesn't grant table rights by
  default: new tables get `service_role` rights from default privileges, but `anon` and
  `authenticated` need explicit grants in the migration (see `api_grants`).
- Edge Functions use `@supabase/server` `withSupabase`; the database admin client is
  `supabase/functions/_shared/admin.ts` (new `sb_secret_` keys go only in the apikey header).
  `verify_jwt` settings live in `supabase/config.toml`.
- Deploy: push (the `supabase-deploy` workflow). Needs GitHub secrets `SUPABASE_ACCESS_TOKEN` and
  `SUPABASE_DB_PASSWORD`, added by the owner. With the Supabase CLI and a token you can also run
  `supabase db push` / `supabase functions deploy` yourself.
- Function secrets (set by the owner in Supabase, never in code): `STRIPE_SECRET_KEY`,
  `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`, `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_SIGNING_KEY_ID`,
  `MUX_SIGNING_KEY_PRIVATE`, `DEEPSEEK_API_KEY` (recipes, splitting, timing), `ASSEMBLYAI_API_KEY` (writes out a video's sound). GitHub secrets: `EXPO_TOKEN`, `DEEPSEEK_API_KEY`, the Supabase ones.
- Demo content comes from `src/data/sample.ts` via `scripts/seed-sql.ts`; remove before launch
  with `delete from public.profiles where demo;`.

## Progress tracking

- `docs/mvp-progress.md` is the tracker. Update the relevant row in the same commit as the work
  (statuses: done, in progress, next, not started, blocked; first passes say "owner to review").
- The owner also has a dashboard in Claude's app generated from this file
  (`scripts/progress-json.py`). Only Claude can republish it; if you're not Claude, just keep the
  markdown current and note "dashboard not refreshed" in `docs/handoff.md`.

## Docs

`docs/README.md` indexes everything: product brief, information architecture, design system,
frontend conventions, Stripe plan, diagrams (Mermaid, update them when a design changes), legal
drafts (`docs/legal/`), handoff and tracker.
