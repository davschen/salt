# MVP progress

Source of truth for progress until MVP launch. Update it in the same change as the work,
and update the owner's progress dashboard to match (Claude only; see `AGENTS.md`).
Statuses: `done`, `in progress`, `next`, `not started`, `blocked`.

Screens are designed one at a time with the owner, then built, then reviewed in light and
dark mode before the next screen starts.

Buildout order (owner, 2026-12-10): tab bar shell first, then the recipe creation experience,
then the recipe overview filled with a recipe made through creation. Fake data before
Supabase; no sample content invented ahead of creation.

Recipe creation prototype (iterating with owner): https://claude.ai/artifact/PcQjJ1ssR7ED1BVbdKyNAt

Home prototype (first pass, the app's launchpad): https://claude.ai/artifact/Kv8As2CTzDbdrWTcDz3t69
Home decisions: Community only (My content moves to Profile); one full-bleed 4:5 card at a time, autoplay muted,
creator and serif title below, paid/free badge; centered wordmark, + left, search right; New recipe page
slides in from the left; floating pill tab bar.
Early days (little content): seed with the owner and friends, a handful of invited creators, creators
reposting videos they already made, and open sign-up. Home is one list, newest first, with no
sections (owner, 2026-12-29: he invites the creators himself, so all of it is picked; a recommended feed waits until there are
many creators); the end of the feed nudges people to post ("Make the next one"). Sign-up goes straight to Home, no follow step.
Home cards (owner, 2026-12-11): creator with posted time and Follow; title; like with count, "N cooked it",
save. "Cooked it" counts people who finished the recipe in cook mode, photo or not. Needs: the backend
records a cook-mode completion per person per recipe.
Tapping "N cooked it" opens a sheet of who cooked it and when, people who posted a photo first.
Badges are 30px; the volume button and Pick badge use the new glass fill. Icons use four sizes
(16, 20, 24, 28) with strokes that scale with size (design system sections 11 and 12).

App build, first pass (2026-12-11, `feature/app-shell`): tab shell; Home feed with sample data,
who-cooked-it sheet and end block; new recipe flow (camera roll with + picker, chapters with
split and descriptions, details with title, serves, free or paid, publish into the sample feed).
Not in this pass: per-step ingredients, swipe from Home to New recipe,
search, video on Home cards (sample stand-ins until real video exists).

Recipe view prototype (first pass): https://claude.ai/artifact/KDGkDk8f9VNA5AFkvG1uz7

Settled in prototypes, to add to the design system at the next sync:
- All icon buttons are circular (36px, secondary fill and its subtle border; 28px inside dense rows).
- Buttons on top of video use the small (36px) size; Next sits top right on video screens.
- Flow screens have no stepper; navigation is native (system header and back button, 2026-12-13).

## Foundations
| Item | Status | Notes |
|---|---|---|
| Agent workflow (Claude, DeepSeek, Muse) | done | Tested end to end: DeepSeek added .gitignore |
| Product brief | done | `product-brief.md` |
| Information architecture and sitemap | done | `information-architecture.md` |
| Architecture diagrams (backend, frontend) | done | `diagrams/` |
| Design language: atoms | done | Gallery direction, synced from the design canvas 2026-12-10; `design-system.md` |
| App scaffold: Expo, Uniwind, tokens, light and dark | done | Merged to main with the Gallery tokens |
| Frontend conventions and code checks | done | `frontend-conventions.md`; typecheck, lint, token rule, Prettier, Jest |
| Design library: first components (`src/ui`) | done | Text, Icon, Button (with loading state), IconButton, Badge (glass), Avatar, Divider |
| Tab bar shell: Home, Saves, Profile | done | Floating pill tab bar; merged 2026-12-12 |
| Data layer on Supabase, shared viewer state | done | `src/data/source.ts`: Supabase in the app, sample data in tests and the web preview |
| Test suites: screen, accessibility, visual, design rules, size budget | done | 247 tests incl. data layer and payments (DeepSeek), 32 visual checks (light and dark) |
| Design reviews (visual, product, accessibility) | done | First round 2026-12-12; fixes and owner decisions applied (`design-system.md` section 13) |
| Backend accounts: Supabase, Mux, Stripe | done | Supabase ljgnbqcrkiwjvvelshoc; Stripe sandbox "Salt sandbox"; Mux development token and signing key |

## Screens (design, then build, one at a time)
| Screen | Design | Build |
|---|---|---|
| Sign up and sign in | done | done |
| Welcome and sign-in (skippable; actions that need an account reopen it; email, code, name for new accounts) | in progress (prototype: https://claude.ai/artifact/1V5fZB8drnjuTo7nB2xTWM) | in progress (email, code, then a name only when you're new: with frontend; the signed-out Profile page as `prototypes/welcome/signed-out.html`, chosen 2026-12-25) |
| Recipe: full-screen video and overview | done | done (rail now bottom-aligned beside the title; share is a paper airplane) |
| Swipe between tabs | in progress | first pass, owner to review: Instagram-style pager (pages follow your finger): gallery ← Home ↔ Saves ↔ Profile; floating Liquid Glass bar whose highlight slides along. Search has none |
| Caching and loading states | in progress | first pass, owner to review: last session's feed, recipes and creators shown at launch (saved on the phone up to 5 h), lists seed recipe pages, creator pages prefetched from the player; skeletons on Home, Saves, collections, creator; poster frames until a video draws |
| Recipe: swipe through the feed | in progress | first pass, owner to review: from every page a video grows out of its picture, words and all, and flies back into it, like the preview (2026-12-23); full-screen player is a vertical pager of your feed (swipe up for the next, only the visible one plays); swipe left opens the creator's page; swipe right anywhere goes back (system gesture, follows your finger) |
| Home: section headlines | in progress | owner's design, first pass to review: in-feed head (claw over title over line) hands off to a pinned banner (claw left of title) with the claw animation; next section pushes it away |
| Comments: delete your own | in progress | first pass, owner to review: ⋯ on your own comments → Delete (confirm). No editing |
| Recipe: edit and delete your own | in progress | second pass, owner to review: ⋯ on your own recipe → Edit opens the new-recipe screen filled in (everything but the video can change), with Save; delete (confirm; removes the Mux video) |
| Recipe: ingredients and steps sheet | done | done (moved 2026-12-19 from the player to cook mode: "Full recipe" in cook's top bar; tapping a step goes to it. The player shows the video credit under the creator) |
| Sign-up wall and paywall | done | done |
| Creator page | done | done |
| Follow → subscribe drawer | in progress | first pass, owner to review: Follow (Home card, player, creator page) follows at once, then a drawer offers Subscribe · $X/month or Not now (keeps the follow). Only for creators with paid recipes, once per creator per session, never on unfollow |
| Cook mode | done | done; 2026-12-22, owner to review: sound returns on each new step, and closing part-way offers to resume, servings scale the steps too |
| Cook mode and time (owner's brief 2026-12-22, 10 tasks) | in progress | Tasks 1–9 (save the whole cook, Overview, timing data, reading captions: needs `DEEPSEEK_API_KEY` in Supabase, timers with an alarm, notifications, Continue bar, schedule, calendar and groceries) built, owner to review; a finished timer has its own view (2026-12-24); since then a schedule as a timeline in the video's order, with days as headers, the day and time picked in the title and starts you can move, a square video and full screen (2026-12-24); loud alarms wait for the owner |
| Salt splits the video (owner's brief) | done | Paid previews are 10 seconds; paste or write your recipe; Salt splits the video, suggests ingredients, going by the pictures and the voiceover together, before the upload; drag any cut by its bar; Unsplit asks which step to merge with, and can undo. Owner to review, first on a real phone. How well it splits: `docs/split-video-results.md` |
| New recipe: one screen (replaces the paste, chapters and details screens) | in progress | Tasks 3 to 6 of `prototypes/recipe-overview/` built from the approved prototype (https://claude.ai/artifact/2QCcVPq4oEq8HAW1BCcUje), owner to review on a phone; next: faster (7), finer cuts (8) |
| Edit a posted recipe (steps, ingredients, starts) | done (reuses the new-recipe screen) | next: `docs/tasks/frontend.md` Task 2, `docs/tasks/backend.md` Task 1 (today only title and description) |
| New recipe: publish while uploading | in progress | second pass, owner to review: Publish goes straight to Home at your post: blurred preview, "Uploading…", percent and a thin strip until the video is in; the percent counts linking too, and the post is there at the end of it |
| New recipe: upload | done | done (since 2026-12-29 it goes on where it was after a drop, and the steps' own things go first; real gallery with full or limited access; background upload; first real recipe published with its video) |
| New recipe: step marker | done | done |
| New recipe: drafts | in progress | first pass, owner to review: ✕ is the only way out, unfinished recipes save as drafts in Profile with a toast |
| New recipe: chapters screen, one layout | in progress | built, owner to review: 2:3 video with a full screen button, big description text, the same fields watching and describing, description and ingredients scroll together, Split only on the main view, full screen springs back when dragged down, film strip stretches for precise drags |
| Payouts setup | done (Stripe's form and payouts page inside salt, owner to review) | done |
| Home feed (one list, newest first; the bar hides as you scroll) | done | done |
| Profile: My content and metrics | done | done |
| Search | done | done |
| Comments and I made this photos | done | done |
| Saves: folders on top, All grid, save-to-folder drawer | first pass (owner to review) | first pass (folders in the database, private to their owner) |
| Meal calendar (replaces Saves; PRD 2026-12-20) | done, owner to review | all steps: prototype approved; `calendar_entries` (saves copied to Anytime); calendar-add button on Home cards and the player rail (locked on paid recipes without a subscription, with a Subscribe bar); add drawer (meal, week strip, tap to plan/move/unplan); Calendar tab (Week, Month, Today, Anytime, long press Move/Remove, subscriber look); grocery list (Today / Next 3 days / This week, merged lines, ticks kept on the phone). Saves screens, bar, drawer and folders code removed; `saves`, `folders`, `folder_items` and `saves_count` dropped (migration 20261221042314). Step 7: the app has no creator "saves" stat or Community tab yet, so "on calendars" (recipes.calendar_count, distinct people) is ready for when they're built |
| Profile: subscriptions, earnings, settings | done (prototype: https://claude.ai/artifact/LNmTnJqc49JSb4ptwSjfR9) | first pass (owner to review); Personal info, Privacy, Help, legal links not built yet |

## Backend features
| Feature | Status |
|---|---|
| Auth | done (email code, confirmed on the owner's phone; Apple and Google later) |
| Data model and access rules | done |
| Video upload and signed playback (Mux) | done (direct upload, signed links, intro-only preview enforced by Mux; first real recipe published with its video) |
| Web checkout and creator payouts (Stripe) | in progress (subscription, payment, trial, decline and cancel work in the sandbox; paying twice, refunds, disputes, a creator leaving and a missing key go wrong: seen 2026-12-26, tasks in `docs/tasks/backend.md`, the switch to real money in `docs/going-live.md`. Still to try: the hosted checkout page from the app, and a creator's payout onboarding) |
| Webhooks | done (sandbox: a paid subscription gives access, cancelling removes it; verified 2026-12-16) |
| Notifications | in progress: built as in the approved mock (https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4), owner to review. A real push on a phone not seen yet |
| Search | done |
| Email sender | in progress (sign-in codes come from hello@cookwithsalt.com since 2026-12-25, and one reached another address; it forwards to the owner. New-recipe emails and reminders use it too) |
| Phone logs for debugging (`client_logs`) | done (frames, upload, gallery, publish errors; agents read them with SQL) |
| Account deletion (required by Apple) | first pass: `account` server function deployed; untested on a real account |
| Sign in with Apple and Google | not started |
| Ingredient entry when describing a step | in progress: owner picked A (type a line that sorts itself), built in the app, owner to review (`prototypes/ingredients`) |
| Splitter rules in one file | done; the eight demo videos were dropped (owner, 2026-12-23) |
| Limits on AI and upload use | not started: `docs/tasks/backend.md` Task 6 |
| Automatic check that paid recipes stay locked | not started: `docs/tasks/backend.md` Task 7 |
| Creator tools (handoff doc 2026-12-20, 6 tasks) | in progress: Task 1 done, owner to review (Earnings: monthly price editor $1–$100, no yearly price since 2026-12-26, free trial None / 7 / 14 days; Subscribe page trial copy and "Start free trial"; checkout adds `trial_period_days`; one trial per fan and creator via `past_subscriptions`). Sandbox checkout with a trial still to try from the app. Task 2 done, owner to review (founding fee: `profiles.fee_percent`/`fee_until`, owner-only `private.make_founding`, checkout uses the effective fee, daily `fee-reset` moves expired founders' Stripe subscriptions to 10%, Earnings line and Profile badge). Task 3 done, owner to review (`subscribers` server function: the caller's own subscribers with emails, `?format=csv`; Profile row "Your subscribers" for creators who have posted; `/subscribers` page with count, list and Export as CSV to the share sheet; privacy draft sentence). Task 4 done, owner to review (`notify` emails a new recipe once to subscribers who haven't opted out, logs instead of sending until `RESEND_API_KEY` is set; signed `unsubscribe` link; "Email this to my subscribers" toggle above Publish; `/emails` page with per-creator switches and the creator default). Owner step: set `RESEND_API_KEY` (and later a salt sender domain). Task 5 done, owner to review (Substack paying-fan import: `linked_memberships` + `substack_bridges`, paid access via `private.linked_to` in `can_watch` (calendar rule included), `import-substack` function, `/import` page, "Member via Substack" on the creator page). Next: Task 6, subscriber sources and cancellations |
| A creator's link for their bio, and its web page (`prototypes/link`) | in progress (2026-12-31: every picture on a creator's page says Free or Paid, owner to review; 2026-12-27: pages open without the owner's test recipes, a preview only he can open, subscribing and cancelling on the web; `docs/tasks/backend.md`) |
| Web pages for SEO | not started |
| Moderation basics (reports, blocking, takedown) | in progress: built as in the approved mock (https://claude.ai/artifact/Vzoxmu7hR7uwfcx5pFQphR), reporting and Reports tried and fine on the owner's phone (2026-12-23). Not tried yet: taking down, blocking, and either against Stripe |

## Launch
| Item | Status |
|---|---|
| **Blocker: remove demo content** (one paid demo recipe is left, Crispy fried chicken cutlet, a licensed test clip; its credit shows in the player). Before any public release: `delete from public.profiles where demo;` (its sample subscribers of the owner's go with it; then also `delete from private.joins where fan_id is null;`) and delete its Mux asset (id in `scripts/demo-media.json`) | not started |
| **Blocker: remove test recipes** (videos posted from real accounts while testing, including any not made by us). The demo cleanup misses these because they aren't marked `demo`. Some are the owner's screen recordings of other people's Instagram Reels (2026-12-23), so all of those go before anyone else gets the app, test builds included; the owner has said they'll delete them. Before any public release: the owner lists the recipes to keep, then delete the rest with the `video` function's `delete` action, which also removes the Mux video | not started |
| **Blocker: privacy policy names the AI services.** AssemblyAI (sound) and DeepSeek (pictures and text, in China) are in the draft since 2026-12-25. Open: whether DeepSeek's model moves to a company in the US, and a lawyer's look | in progress |
| **Blocker: California's renewal rules** (a reminder once a year to every subscriber, and a clear yes to renewing at checkout). The reminders are built and send nothing until live ; the yes at checkout is in | in progress |
| Company (a California LLC; the owner is setting it up) | next |
| Apple and Google developer accounts | not started |
| Terms of service and privacy policy | in progress (drafts: https://claude.ai/artifact/PRCXap91KSLnp8krPPDkh2 and https://claude.ai/artifact/4C5wztSYYU7LbQdj3hnR8M; need placeholders, refund policy, lawyer review) |
| Test builds (TestFlight, internal testing) | next (being prepared so that only Apple's sign-up and one key are left for the owner; `docs/tasks/backend.md`) |
| First creators recruited | not started |
| App Store and Play Store review | in progress (the store page is drafted in `docs/store/listing.md`, owner to approve; iPhone and US first) |
