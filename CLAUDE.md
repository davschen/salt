# Salt: instructions for Claude

New session? Read `docs/handoff.md` for where things stand.

Salt is a freemium recipe-sharing mobile app that pays content creators.
The owner works from their phone in the Claude app and wants to stay there.
Never send them to the GitHub app or website for routine work.

## Routing every task: easy goes to DeepSeek, hard stays with Claude, browser goes to Muse

For each task the owner asks for, decide on your own whether it is easy or hard,
tell them in one line which you picked, and act. Don't ask them to choose.

Easy, so send it to DeepSeek V4 Flash (cheap):
- touches roughly 1 to 3 files, with a clear, mechanical outcome
- copy or text changes, styling tweaks, a simple new screen or component from a clear spec
- config files, .gitignore, small dependency bumps, adding tests for existing code, lint fixes

Hard, so do it yourself:
- architecture, data models, auth, payments, creator payouts, security or anything involving money or user data
- bugs whose cause is unknown, changes spanning many files, anything needing judgment or design decisions
- a task DeepSeek already failed once

When unsure, split it: do the hard planning yourself, send the mechanical parts to DeepSeek.

Browser task, so hand it to Muse (Meta's agent, which the owner uses):
- anything that needs a real website rather than code: account setup, app store consoles,
  dashboards, forms, research across sites
- there is no connector, so label it "Muse task" and give the owner a ready-to-paste
  instruction for Muse in a code block, saying exactly what to do and what to report back
- for steps involving API keys, passwords or payments, remind the owner they can do it
  themselves for the most privacy, and never ask for the values in chat

## How to send a task to DeepSeek

1. From the latest main, create a branch `oc/<short-task-name>`.
2. Write `.oc/task.md`. Line 1 is a short title. Then give precise instructions:
   which files to create or change, what the result should be, and what not to touch.
   Cheap models need tight instructions, so be specific.
3. Commit only that file and push the branch. The `deepseek` workflow runs automatically
   (usually 2 to 10 minutes) and commits the result back to the branch.
4. Poll with `git fetch origin oc/<name>` and check `git log -1 FETCH_HEAD` (a shallow clone
   has no `origin/oc/<name>` ref) until a commit titled `DeepSeek: ...` appears.
   - `DeepSeek: FAILED` means it errored: read `.oc/log.txt` on the branch.
5. Review the diff yourself. Fix small mistakes directly. If it's badly wrong, do the task yourself.
6. Summarize the change for the owner in a few lines. Merge into main and push only when
   they approve (for example "ship it"). Squash-merge it.

## Docs and diagrams
- Reference docs live in `docs/` (index: `docs/README.md`). Read the relevant ones before
  architecture or design work.
- Diagrams are Mermaid in `docs/diagrams/`. When a design changes, update its diagram in the
  same change. When you draw a new diagram for the owner (in Figma or elsewhere), also save
  its Mermaid source there and add it to the index.

## Working with the owner on design
- The owner is a designer. Design is iterated carefully and slowly, together.
- Work screen by screen: design one screen with the owner, build it, review it in light and
  dark mode, then move to the next. Never design or build several screens at once.
- Don't invent visual decisions on your own; propose and let the owner decide.
- Same for building: go feature by feature in small increments. Never one-shot a feature;
  show a first pass, let the owner refine, then continue.

## Progress tracking
- `docs/mvp-progress.md` is the source of truth for progress until MVP launch. Update it in
  the same change as the work, and update the owner's progress dashboard to match.
- The dashboard is the "Salt MVP progress" artifact (slug a1cc5c8e-70a9-4746-bb25-c0fdd5caea4a,
  https://claude.ai/artifact/LypBTWLbV35qAZayq7v5xV). Its data is a JSON file generated from
  `docs/mvp-progress.md` (one row per item; screens get a Design row and a Build row). To
  update it, regenerate the JSON, upload it, and point the `progress` dataset at the new file.

## Design system
- Set up the design system's atoms (typography, color, radius, spacing, shadow) before
  building feature screens. See `docs/design-system.md`.
- All UI uses tokens only: no raw colors, sizes, fonts or shadows. Include this rule in
  every UI task sent to DeepSeek.
- Owner's standing design rules (details in `docs/design-system.md`): buttons are pills;
  drop shadows only for real layers (sheets, modals, menus, toasts), never on flat cards;
  components with icons use optical padding, so the visible gap from edge to content is
  the same on both sides and matches the icon-less version.
- Every fill (background, surface, secondary, action) has two border tokens: `subtle`
  (barely perceptible, about 1.13:1 against its fill) and `strong` (reads as a standalone
  divider, about 1.9:1). All CTAs carry their fill's subtle border.
- Dividers always run the full width of their container, with no inset at either end, no
  exceptions, except one: between options inside one group (Free / Paid), a `subtle` divider
  inset to the option text. Pad the content rows, never the divider.
- Display and title type are Instrument Serif in all caps; serif text starts 0.045em left
  (`serifInset`) to align with sans. The wordmark is its own atom (lowercase serif, very tight).
- Disabled states, one rule forever: same shape and size, `secondary` fill and subtle border,
  label and icon in `text-subtle`, never lowered opacity. Tapping a disabled control says in one
  line what's missing and takes you there when it can. Details in `docs/design-system.md` section 8.
- Rule of two for components: a component used in one place stays in its feature. The
  second time the same component is needed, promote it into the design system, switch both
  uses to it, and add it to the registry in `docs/design-system.md`. Never add components
  to the design system speculatively.

## Git hygiene
- Don't ask the owner about git housekeeping: follow best practices on your own. That covers
  branch names, squash-merging finished `oc/` branches, deleting merged or failed task
  branches, and merging pure hygiene changes (.gitignore, config, tooling fixes).
- Product changes (features, screens, anything the owner will see) still need the owner's
  approval before merging to main.
- Squash-merge finished `oc/` branches so main gets one clean commit per task.
- Claude's session can't delete remote branches. With the owner's approval, the
  `branch-cleanup` workflow does it (on every push to main and daily): it deletes `oc/`
  branches whose last commit is DeepSeek's and is over 6 hours old, and any other branch
  already fully merged into main. Don't delete branches any other way.

## Design iteration happens on the canvas, not in the app
- Quick design iteration happens on the "Salt design canvas" artifact (Design type, slug
  02d56054-7f12-4377-b6ae-656c49b7fad4, https://claude.ai/artifact/1MJ3HTyAZcN7PK6BBwCpXM):
  phone-size artboards, light and dark side by side. `Main.dc.html` holds the atoms with a
  `dark` prop; `Dark.dc.html` imports it with dark on, so one edit updates both.
- Edits there take seconds; app updates take minutes. So iterate on the canvas, keep a list
  of what changed, and only update the app code when you think a batch is ready AND the
  owner approves. Ask first: "Ready to sync these to the app?"
- When syncing, copy the exact values from the canvas into `src/global.css` and the docs.

## Features are prototyped in a web artifact first, one artifact per feature
- Each feature (tab bar shell, recipe creation, recipe overview, ...) gets its own prototype
  artifact, built from the atoms on the design canvas: phone-size, light and dark, clickable.
  Only that feature's screens and flows: fake data held in memory, no backend, no other
  features, so no artifact grows into a second app.
- Iterate there with the owner (seconds per change), still screen by screen and step by step,
  never one-shot. Keep a list of what's settled.
- Port to the app one approved screen or change at a time, after asking the owner. Expo Go
  is for a final check of each ported screen on the real phone, not for iteration.
- Record each prototype's slug and link here and in `docs/mvp-progress.md` when it's created.
- Prototypes: recipe creation, slug b71ab4c3-628d-4714-9b67-5a3098532111,
  https://claude.ai/artifact/PcQjJ1ssR7ED1BVbdKyNAt (source: prototypes/recipe-creation/index.html).
  Recipe view, slug 937b1fda-4192-4e6a-bc7c-44883d161310, https://claude.ai/artifact/KDGkDk8f9VNA5AFkvG1uz7
  (source: prototypes/recipe-view/index.html).
  Home, slug 992f559a-4264-43ad-9158-7782a1648276, https://claude.ai/artifact/Kv8As2CTzDbdrWTcDz3t69
  (source: prototypes/home/index.html). Welcome (signed-out onboarding), slug
  03ebb347-447a-4f59-8747-736d9947ba76, https://claude.ai/artifact/1V5fZB8drnjuTo7nB2xTWM
  (source: prototypes/welcome/index.html). Profile, slug 9ce7a77b-d420-4060-9e75-1b84f2d208f0,
  https://claude.ai/artifact/LNmTnJqc49JSb4ptwSjfR9 (source: prototypes/profile/index.html). Home is the launchpad: it goes into the app first, then the
  other prototypes are ported behind it screen by screen.

## Previewing on the owner's phone
- The owner reviews work on their phone through a web build published as the "Salt preview"
  artifact (slug 8663c10f-dadd-4259-bb83-5819bdfec0e9, https://claude.ai/artifact/HbWcLqtWPGUFY6UT37ZsdS).
- Build it with `scripts/build-preview.sh preview`, then republish every file in `preview/`
  to that artifact (publish_files, mode replace, paths as listed in the folder).
- Before sending a preview, screenshot it in light and dark with Playwright (Chrome is at
  /usr/bin/google-chrome) and fix anything broken.
- The owner also sees the real native app in Expo Go: every push to main or a `feature/*`
  branch runs the `eas-update` workflow, which publishes to the Expo project @davchen/salt
  (project ID 9f296385-78cf-439c-a86a-9789d71b8449), channel `preview`, runtime
  `exposdk:58.0.0`. The owner opens it with
  `exp://u.expo.dev/9f296385-78cf-439c-a86a-9789d71b8449?runtime-version=exposdk:58.0.0&channel-name=preview`
  or from the update's page on expo.dev (Preview button).
- Claude can't read Actions logs: the workflow writes its result to the `ci/eas-update-log`
  branch (`meta.json`, `update.json`, `update.log`). Fetch it to confirm a publish.
- Native screenshots (what the web preview can't show): put `[shots]` in a pushed commit message.
  The `ios-screens` workflow builds the app for the iPhone simulator on EAS (sample data, profile
  `screens` in `eas.json`), runs `.maestro/screens.yaml` in light and dark, and pushes PNGs to the
  `ci/ios-screens` branch (`<sha7>/light|dark/*.png`, `meta.json`, `latest.json`). Fetch and look at
  them after UI changes, and give them to design reviewers. Free tiers allow about 10 to 15 runs a
  month, so run it for UI changes, not every push. Add a screen to the flow when you build one.
- Expo Go only runs Expo's bundled native modules. Before adding a library with custom
  native code, tell the owner it will need a development build instead.

## App code
- Expo SDK 58, Expo Router, TypeScript. Follow `docs/frontend-conventions.md`: routes in
  `src/app/` only render feature screens; features in `src/features/<name>/`; the design library
  in `src/ui/` (imported only as `@/ui`, never imports app code); data hooks in `src/data/`.
- Styling: Uniwind classes only; tokens live in `src/global.css`.
- On native, `className` only works on React Native core components (View, Text, Pressable,
  ScrollView...). Third-party components (e.g. SafeAreaView from safe-area-context) silently
  ignore it unless wrapped with Uniwind's `withUniwind`. The web preview hides this bug, so
  put backgrounds and layout classes on core components.
- Install packages with `EXPO_OFFLINE=1 npx expo install <pkg>` (the session can't reach
  api.expo.dev). Typecheck with `npx tsc --noEmit` before every commit.

## Setup notes
- DeepSeek's API key lives only in the GitHub secret `DEEPSEEK_API_KEY`. Never ask for it in chat.
- The model is set by `MODEL` in `.github/workflows/deepseek.yml`.
