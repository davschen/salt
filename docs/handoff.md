# Handoff: state of salt

For any agent picking up this project. Read `AGENTS.md` first (rules, stack, workflows), then
this file, then `docs/mvp-progress.md`. Update this file at the end of every session: the current
state, a dated line in "Session log", and the open questions.

Last updated: 2026-12-22 (Claude).

## Current state

**Two builders from 2026-12-23** (`AGENTS.md`, "Two builders"): backend `docs/tasks/backend.md`, frontend
`docs/tasks/frontend.md`.

**Just built (2026-12-23): the new-recipe screen**, from the owner's approved prototype
(`prototypes/recipe-overview/`) and their feedback since; owner still reviewing on their phone.

**Just built (2026-12-22): Salt splits a new recipe's video.** Tasks 1 to 7 of the owner's brief are
done; Task 8 (hear the sound before the upload) is built and worked on the owner's iPhone (19 seconds for a 79-second video); the owner is reviewing on their phone. See the session log and `docs/split-video-results.md`.

**Branches. If you cloned `main`, check out `feature/backend` now (`git fetch origin feature/backend && git checkout -b feature/backend FETCH_HEAD`): it is where all current work lives.** `main` holds the app up to the first merged build. `feature/backend` holds
everything since: the Supabase backend, payments, video, and every screen change listed below.
It is NOT merged; the owner reviews in Expo Go (every push publishes there) and says "ship it".

**App (Expo, on `feature/backend`).** Every MVP screen exists: Home feed, recipe player with
paywall, recipe and comments sheets, subscribe, cook mode, creator page, search, Calendar
(meal planning with a grocery list; replaces Saves), Profile, sign-in, and the new-recipe flow (camera roll, chapters, details, publish).
Recent work, newest first:
- Meal calendar (PRD steps 2–6): calendar-add button, add drawer, Calendar tab, grocery list. See the session log.
- Native navigation, parts 1 and 2 of 3: system headers and back buttons on pushed screens
  (`src/lib/native-header.ts`), native search field, transparent headers over video; every
  sheet is now the platform's own (`@expo/ui` BottomSheet in `src/ui/primitives/sheet.tsx`).
  Part 3 done: the tab bar is the native one (`src/features/shell/native-tabs.tsx`), icon-only; the owner chose one piece at a time, with
  serif titles in headers and salt colours kept.
- New recipe: picking a video opens the chapters screen at once with a skeleton and a
  "Preparing your video" bar; the video then uploads to Mux in the background with a progress
  bar (`uploadVideo` in `src/data`), and carries on after Publish (`publishPost`). Describing a chapter shrinks the
  video into a card above the field (as in the recipe-creation prototype); the description uses
  `subheading` type.
- Film strip: one continuous track of frames cut into chapters.
- Profile rebuilt from `prototypes/profile/`: one profile for everyone (there is no
  creator/fan distinction anywhere in the app), "⋯" menu with Edit profile (sheet) and Share
  profile, stats row, recipe grid, Subscriptions and Earnings pages, Appearance checklist,
  Sign out, Delete account (`account` Edge Function).
- App icon: the claw mark on brown (`assets/salt.icon`, Android adaptive icon, splash).
- Saves: Collections as profile-style rows (name + count + chevron → collection grid); All is a two-column thumbnail grid only. Save flow still says "folder" in places.

**Backend.** Supabase project `ljgnbqcrkiwjvvelshoc`; migrations in `supabase/migrations`
(file versions match the remote history). Edge Functions: `subscribe`, `stripe-webhook`,
`payouts`, `back`, `video`, `account`. Email-code sign-in through Resend's test sender (codes
reach only the owner's email until salt has a domain). Stripe sandbox account
`acct_1UlsDNRpdo8KFZms`, webhook `we_1UlwBLRpdo8KFZmsWyRtEoQJ`.

**Not yet verified end to end:** a real publish through Mux on the phone, a Stripe sandbox
checkout and payout, account deletion on a real account, native headers on a real phone.

**Tests.** `npm run check`: 584 Jest tests. `npm run test:e2e`: Playwright visual checks.
Native iPhone screenshots via `[shots]` commits.

## Where things are

- Prototypes: `prototypes/{home,recipe-creation,recipe-overview,recipe-view,welcome,profile}/index.html`.
- Design canvas: `design-canvas/` (`Logo-claw.dc.html` has the final mark and wordmark).
- Legal drafts: `docs/legal/terms.md`, `docs/legal/privacy.md` (placeholders in [BRACKETS];
  the owner edits the originals in Claude's app, links in `CLAUDE.md`).
- Wordmark generator: `scripts/wordmark.py`.

## For the owner

Ready to try, or waiting for a decision. Newest first, one line each, with who asked (backend or frontend).

- Decide (frontend): the mock of notifications, https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4. Is a bell on Home right, and should Salt ask after a follow?
- Decide (frontend): a list of what was taken down, inside Reports? Today a take-down or suspension can be undone only for a few seconds after.
- Try (frontend): reporting and blocking. ⋯ on someone else's recipe, comment or page; Profile has Blocked people and, only for you, Reports.
- Try (backend): new recipes, three ways: a silent video with words on screen, one where you talk, and a short pasted caption. Are the steps right, and is the wait no longer?
- Veto (backend): suspending a creator pauses what their subscribers pay until it's undone.
- Check (backend): the owner's account was found by name in the `safety` migration; if Reports doesn't show in Profile, it wasn't.

## Open questions for the owner

- Film strip thumbnails: fixed on the simulator; confirm on the owner's phone (`client_logs`,
  area `frames`, shows what happened).

- Ship `feature/backend` to main.
- Home: the floating tab bar covers the first card's title, and the gap between cards is about
  100pt. Waiting on the owner's call (may be solved by the native tab bar).
- Profile rows not built yet: Personal info, Notifications, Privacy, Help, Terms and Privacy links
  (need public web pages). Avatar is 96pt where the prototype has 80.
- Welcome screen: prototype done, owner reviewing before it's built.
- Refund policy and the [BRACKETS] in the legal drafts.
- GitHub secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` for the `supabase-deploy`
  workflow (until added, backend deploys need Claude's Supabase connector or the Supabase CLI).

## Session log

- 2026-12-23 (Claude, frontend): Mock of notifications (`prototypes/notifications/`), waiting for the owner. My picks: a bell on Home beside Search; the question in the drawer you already get after following someone, with the phone's own question only after a yes; no second question for whoever said yes for a cook timer. Differs from `information-architecture.md`: new recipes come from people you follow, not only those you pay. Needs work beyond the screens: comments have no replies yet, turning off one person needs a place on their page's ⋯, and the server has to send them.
- 2026-12-23 (Claude, backend): Every ingredient gets an amount when nothing was pasted: said, on screen, seen, else what's usual for the food you see, marked as a guess. Only water for boiling and oil for deep-frying may stay blank. An amount written as "1/2" or in quotes is read too (it was dropped). `client_logs` area `split` now has `ingredients` and `unmeasured`.
- 2026-12-23 (Claude, planner): The owner tried the scrub bar, the ⋯ fix, editing a posted recipe and pasted butter: all good. Missing amounts without a pasted recipe went to backend; a mock of notifications to frontend.
- 2026-12-23 (Claude, frontend): Reporting and blocking, as in the approved mock (`features/safety`, `lib/safety-flow.tsx`, routes `/blocked` and `/reports`). Every ⋯ on something that isn't yours has Report and Block (`safetyItems`). From the comments, that sheet closes before the report opens: iOS shows one at a time. My choices beyond the mock: no Undo after a block that ended a subscription, since it wouldn't bring it back; "See their page" on a reported account; a line on your own recipe when salt took it down, with the reason; a line on Profile when your account is suspended. **Undoing a take-down or a suspension is only offered right after it, for a few seconds: nothing lists what's been taken down.** Seen: in the web preview the ⋯ in a sheet opened over a video is nearly invisible in light mode (its icon follows the video's colours); check it on a phone.
- 2026-12-23 (Claude, backend): `Creator.hasPaid`, known on a creator's own page, decides whether Subscribe is offered there and in the follow drawer.
- 2026-12-23 (Claude, frontend): Three fixes from the owner. No question about how long to wait: a timer shows only when there's a wait (`askWait` is gone). The play icon on a step's picture has the side icons' soft shadow (the owner's answer). Step pictures are named by their video and time, kept in memory only, and a new video starts with none. Also lists a page at a time: Home, the player's feed, search and a creator's page load more as you near the end; Home's "Make the next one" comes after the last. **On your own Profile it's a "Show more" button (my choice)**, because your account rows are under the recipes. Not caught: whether a creator has any paid recipe (Subscribe on their page, the follow drawer) is judged from the recipes loaded so far.
- 2026-12-23 (Claude, backend): Two transcripts. While it hears the sound, the phone sends the video in parts of 15 seconds, in pictures big enough to read (850 on the long side); the new `look` function writes down the words on screen and what the hands do. The split then makes the steps from what's heard, what's seen, the small pictures and the pasted recipe, whose words, amounts and order win but which no longer decides how many steps there are. Gone: at most 7 steps a minute, "under 5 seconds is rare", joining steps under 4 seconds, and the second look. Without a paste each step shows as it's written; with one, once its ingredients are placed. Drafts keep both transcripts (`heard`, `looked`), and merge, split, pasted ingredients and timers use them. Timers take a time from the paste, the voice or the screen, else there's none. A quick test, 14 videos, 2 rounds: cuts right in silent videos 77% → 84% without a paste, talking 93% → 92%, the number of steps within one in 22 of 28, and in 27 of 28 with a paste; the first step comes 1.7 s after everything's read instead of 4. On a phone, see `client_logs` area `look` and `split` (`looksMs`, `first`, `big` kilobytes sent).
- 2026-12-23 (Claude, backend): One rules file, `supabase/functions/_shared/rules.ts`, in plain English; the split, the second look and the recipe reader are built from it. First moved word for word (the questions came out identical), then the rules agreed with the owner: the cook's words come first, step 1 starts at the first instruction, a later step starts with its sentence, estimates go by what's seen. The model says first whether the voice instructs at all; if not, it's treated as silent. The code obeys too (`withWords` in `split-stream.ts`, `tighten.ts`). Cuts right, 5 rounds: talking videos 93% → 100%, silent 77% → 81%; numbers and the re-marked answers in `docs/split-video-results.md`.
- 2026-12-23 (Claude, frontend): Drag the chapter bar to scrub. All in `ChapterBar` (`scrub` prop; the sums are in `src/ui/scrub.ts`) and `useClip`'s `scrub`: paused and rough under the finger (expo-video's own scrubbing mode skips to the latest place), exact on release. While it's held in the player, `useNowPlaying.scrubbing` switches off the feed's page turn, swipe back, swipe to the creator and swipe down. Past the end of a preview it asks to subscribe. A tap jumps on all three screens, in cook mode and the step screen inside the step. My choices: the time inside a step counts from its start, like cook mode's own; no stills yet for slow streams, until the owner says it can't keep up. Checked with a mouse in the web version only: the swipes that compete on a phone (iOS's back swipe from the edge, the feed's pager) are to try there.
- 2026-12-23 (Claude, backend): Reporting, blocking and pages of recipes, sample data and server. The database hides blocked people from each other, suspended people and taken-down posts everywhere (feeds, search, comments, steps, video links): migration `safety`, checked by `supabase/tests/safety.sql` (25 checks on a local copy). The `safety` function does the money: a block cancels what either pays the other at once, no refund; suspending a creator pauses their subscribers' payments, and undoing it carries on (backend's choice, tell the owner). `@/data` has `useSendReport`, `useReports`, `useSettleReport`, and on `useMe` `owner`, `suspended`, `blocked`, `block`, `unblock`; a recipe has `takenDown` with the reason. `useFeed`, `useCreatorRecipes` and `useSearch` load 20 at a time with `fetchNextPage` and `hasNextPage`; `useCreatorRecipes` also gives `total`. `useUpdateRecipe` is gone. Not tried against Stripe yet.
- 2026-12-23 (Claude, frontend): The owner's four quick fixes. (1) ⋯ dropping: every native `Host` ignores the safe area; the ⋯ has a fixed, centred size (36, 44, 48), its picture loads once for the app and the system's dots stand in until then, never its label. **Not checked on iOS**: EAS says the free iOS builds are used up until 2027-01-01. If they still move, next is logging each Host's place and safe area. (2) The title field uses the caps font (`font-display-caps`), so what's typed is what's saved; lint fails on `uppercase` on a `TextInput`. (3) The brown stand-ins and their colours are gone: `Placeholder`, and one `Video` component for all six places that play one. `Media.hue` is now unused by any screen; the backend can drop it. (4) The play icon on step pictures is a bare filled triangle; dark on the gray box, cream on a picture. Seen: the web bundle was already over its size budget before this (1.12 MB of 1.10), so `e2e/budget.spec.ts` fails; not changed.
- 2026-12-23 (Claude, frontend): The owner approved the reporting and blocking mock as it is, and that blocking a creator you pay cancels the subscription, with no refund. What the screens need from `src/data` is at the top of `docs/tasks/backend.md`. (Commit `7cf9527`, named "x" by mistake, is all of "Edit a posted recipe".)
- 2026-12-23 (Claude, frontend): Mock of reporting and blocking (`prototypes/safety/`), waiting for the owner. It shows ⋯ on other people's recipes, comments and pages (Report, Block), a report sheet with reasons, Blocked people in Profile, and a Reports page only the owner sees (Take it down or Keep it, Suspend for an account). Nothing in the app yet.
- 2026-12-23 (Claude, frontend): Edit a posted recipe. ⋯ → Edit (player and Home) opens the new-recipe screen at `/create/overview?edit=<id>`, filled in by the backend's `editPost`; Save sends `savedPost` through `useSaveRecipe`. Closing with changes asks Save, Discard or Keep editing. Emailing subscribers and Paste recipe aren't offered there. "Use them" at Save keeps guesses marked, "Save without amounts" drops them. The old title-and-description sheet and `lib/edit-flow.ts` are gone, so `useUpdateRecipe` has no users left (backend's to remove). To check on a phone: the video, step pictures and moving a start, all from Mux. Also: the plus on "Add ingredient" is at the right edge. Seen, not changed: on Android and web, the ⋯ menu over video draws its pencil in the video's light colour, so it hardly shows in light mode.
- 2026-12-23 (Claude, backend): Pasted ingredients go on the right steps. One question to the model (`_shared/place.ts`, in the `rework` function) sees the paste as written, the steps, what Salt saw go in and the voiceover, for both ways of pasting. Code checks it: nothing lost or made up, divided amounts add up to the recipe's, shares worked out from the video stay guesses. Ingredients on the right step, 13 recipes, 5 rounds: a list with no steps 69% → 100%, a full recipe 97% → 100%; divided amounts right 15 of 45 → 45 of 45; under 1.5 s (`docs/split-video-results.md`). The rules were tuned on those 13, so expect a little less on new ones. Also found and fixed: a bare list was sometimes called "not a recipe". When the model can't be reached, what was there stays and a message says so.
- 2026-12-23 (Claude, frontend): Video credits are back in the player, a quiet line under the creator, for recipes with a `credit` (`features/recipe/credit.tsx`). A credit that ends in a web address becomes a link.
- 2026-12-23 (Claude, backend): Backend Task 1, saving a posted recipe. `save_recipe` in the database saves title, description, serves, access and all steps at once or not at all, as the person saving, so the access rules refuse anyone else's (`supabase/tests/save_recipe.sql`, 8 checks pass on a local copy of the database). It never touches the video, the date or emails. `create/edit-post.ts` opens a post in the draft store; pictures come from Mux's storyboard (one image, 50 pictures; Mux allows only 10 single stills of a video under 100 s). Not yet tried against a real video: look for `client_logs` area `edit`. A cook in progress remembers where the steps started and finds its place again when they change (`keptPlace` in `src/lib/cooks.ts`; one line each in `cook.tsx` and `continue-bar.tsx`).
- 2026-12-23 (Claude): Task lists for the two builders, with the owner: `docs/tasks/backend.md` and `docs/tasks/frontend.md`. The backend one holds the rules agreed for the splitter (the words come first, step 1 starts at the first instruction, where amounts come from) and eight talking videos the owner approved to replace the demos; they go on the owner's account untouched, the owner edits them, and those edits become the test's right answers. Removed `docs/tasks/recipe-overview.md`: Tasks 1 to 6 and 8 are built, and what's left of Task 7 is in the backend list. Docs only, no code.
- 2026-12-23 (Claude, backend): Two chats now share `feature/backend`: this one has the backend and the logic without a look, the other every screen (`docs/claims.md`). The quick picture reading is back (whole stored pictures first, exact ones only for gaps over 1.6 s), encoding one at a time; the crash of this morning came with and without it, so it wasn't the cause. To compare on a phone: `client_logs` "read N of M frames", `quick`, `quickMs`, `encodeMs`, `ms`, against 6.6 to 7.3 s for the 79-second video.
- 2026-12-23 (Claude): Visual pass on the new recipe screen from the owner's feedback, which now wins over the prototype where they differ: Skip alone at the bottom; a taller video; quiet rows above the steps (Serves, Subscribers only, email, Paste recipe, "N ingredients to check" with Start); the gathered ingredients list is gone; a step's ingredients share its words' left edge, its length sits by its name; the step screen has the chapter bar, a play button on the video again, and one bar between two rounded pieces.
- 2026-12-23 (Claude): Task 8, the exact cuts: after the split `create/exact-cuts.ts` moves each start to the exact shot change or sentence, in the background, on the phone, without AI (`docs/split-video-results.md`). Steps you changed, watched or previewed stay. To check on a phone: how long it takes (`client_logs`, area `exact`). Left out: a second question about doubtful cuts. Task 7 (reading pictures faster, 7 s of the 12) is what's left of `docs/tasks/recipe-overview.md`.
- 2026-12-23 (Claude): Ingredients read the same everywhere (owner): sentence case, the amount on the right in `label` (`IngredientLine` in `@/ui`), in new recipe and both cook-mode lists. "Looks right" is a ✓ button; editing is unchanged.
- 2026-12-23 (Claude): Drafts lost their video: `client_logs` said the file in `drafts/` didn't exist when the draft opened (ids 30, 88, 101; first seen 2026-12-22). What removed it isn't proven. A picked video is now copied straight into that folder and never moved; the launch sweep spares anything under a day old; a missing file is copied from the photo library again (`library` id), else the draft says so. A draft closed at "Got the recipe written down?" keeps what Salt had finished. A half-done split still starts over, and an unpublished upload is still discarded and sent again when the draft opens.
- 2026-12-23 (Claude): After a merge or a split Salt writes the step again (the owner's idea): new Edge Function `rework` (`_shared/rework.ts`), `create/rework.ts` in the app. The plain join or split shows at once and stays if Salt can't be reached. Words typed in the app are never rewritten (`typed`), the same ingredient in both merged steps is added up, a split step's ingredients all stay, each in one half. On the 15 test videos: 0.6 s a merge, 1.1 s a split (`scripts/split/score_rework.ts`, read by eye).
- 2026-12-23 (Claude): The owner confirms the crash is gone with the video box's animated size taken out. The glide from the question to the overview is back in another way: the video keeps one size and is only scaled and cropped (`new-video.tsx`). Never animate a width or height around a `VideoView`.
- 2026-12-23 (Claude): It crashed again without the changes below, right after "Got the recipe written down?" showed and before anything was sent. Also taken out: the video box's animated size (`new-video.tsx`); it restarted on every time update. The box now jumps between its sizes. Confirmed on the phone.
- 2026-12-23 (Claude): The owner's iPhone closed the app shortly after picking a video, with nothing logged; cause not proven. Taken out: the quick, all-at-once picture reading of `6a3e68b` (back to exact pictures, one after another, which worked on that phone at 07:35 UTC), the layout animation on the new screen's quotes, and keeping the scroll place while nothing is there yet. New: `src/data/trail.ts` keeps what was under way on the phone and logs it at the next start (`client_logs`, area `crash`), JavaScript errors that end the app included. Don't bring the quick reading back without checking it on a phone.
- 2026-12-23 (Claude): Task 7, first part: on iPhones the video's pictures are first read where a whole one is stored (quick: iOS doesn't have to work them out from the ones before), then only gaps over 1.6 seconds are filled exactly. Not measured yet: compare `quick`, `quickMs`, `encodeMs` and `ms` in `client_logs` (area `split`, "read N of M frames") with 7.2 s for the 79-second video. Still to do in Task 7: the count without losing short cuts, over 5 rounds. Task 8 not started.
- 2026-12-23 (Claude): Built `docs/tasks/recipe-overview.md` Tasks 3 to 6 to the approved prototype: one screen (`create/overview-screen.tsx`) instead of paste, chapters and details, plus `step-screen.tsx` (watch, adjust the start, split) and `/create/preview`. The server's `split-video` now streams a line at a time (`_shared/split-stream.ts`; the old several-pass splitter is gone) and settles the number of steps before showing any. New dependency: expo-clipboard. Choices made: menu items say "Merge with step 1" as in the prototype; "Email this to my subscribers" is a row under "Who can cook it"; toasts stay at the bottom like everywhere in the app; Try again goes once you've changed a step, because it starts over. To check on a phone: whether playing the video while its frames are read slows the reading (`client_logs`, area `split`).
- 2026-12-23 (Claude): The owner approved a prototype of the new-recipe overview (`prototypes/recipe-overview/`), and `docs/tasks/recipe-overview.md` now matches it. What changed: the paste question is back, on the same screen as the video, while Salt works behind it; steps land once, never reshuffled; ingredients are edited only in their step, with a closed "15 ingredients · 4 to check" row above; quality decides and speed breaks ties, so the second look at the number of steps stays. Tasks 1 and 2 marked done. Docs and prototype only, no app code.
- 2026-12-23 (Claude): `docs/tasks/recipe-overview.md` Task 1: Claude Haiku 5.5 doesn't reach DeepSeek on cuts (best 114/138 with a recipe, 101/138 without; the bar is 3 points), so salt stays on DeepSeek. It's far faster (first step at about 2 s) and one word in `_shared/ai.ts` (`AI_PROVIDER`) switches to it. Numbers in `docs/split-video-results.md`. Task 2: only an intro is free (`20261223070000_free_intro_only.sql`); a paid recipe without one shows its description where the step's words go. No recipe was exposed: every paid one has an intro.
- 2026-12-23 (Claude): First real split on the owner's iPhone (79-second video, 7 steps, "looked great"): 19.2 s of waiting. The split is now one question with the pictures and the voiceover in it, then the count review when no steps were written (`once` in `_shared/split-video.ts`), instead of up to four: same scores, the model's part 7.1 s instead of about 12 without a recipe, 4.4 with one. `listen` stays only for scoring. Reading frames is still 6 to 8 s; half as many didn't help.
- 2026-12-23 (Claude): Checked `docs/tasks/recipe-overview.md` with the owner: Haiku first (switch if it holds up), how ingredients work, speed last. Removed `docs/tasks/split-video.md` (all done, and it contradicted the new flow; it's in git history). New go-live blocker: the privacy policy must name the AI services. Docs only.
- 2026-12-22 (Claude): Added the owner's brief `docs/tasks/recipe-overview.md` for the next builder (docs only, no code).
- 2026-12-22 (Claude): Task 8 built: pictures and sound are read at once from when a video is picked (`prepare` in `split-for-me.ts`), the `hear` function has AssemblyAI's sync API write out the sound (`_shared/voice.ts`, the only file that knows them), and `listen` settles the two before anything shows. Nothing changes afterwards. A voiceover more than 10 seconds behind the pictures is left out. Mux captions are gone. Pictures are now one a second (scores the same, half the wait: an iPhone reads about 22 a second). `client_logs`: area `sound` (copying and hearing), area `split` (total wait). Real iPhone, 79-second video: sound copied in 34 ms, 1.2 MB. **Not yet proven: that AssemblyAI takes our .aac files; look in the log after the owner's next try.**
- **Before launch:** AssemblyAI may train on what free accounts send, and only paid accounts can opt out. Move to the paid plan, opt out, and name AssemblyAI (sound) and DeepSeek (pictures and text) in the privacy policy.
- 2026-12-22 (Claude): Task 8, first step (the owner said go): `read-sound.ts` copies the AAC sound out of an MP4 or MOV in plain JavaScript, a piece at a time (checked byte for byte against ffmpeg; 3.5 MB read of a 280 MB video). For now it only runs when a video is picked and logs to `client_logs`, area `sound`; nothing is sent. Waiting for the owner to pick a video on their iPhone. Android not tried.
- 2026-12-22 (Claude): Estimated amounts (owner's request by voice: "it's a first pass"). With no written ingredient list, Salt also estimates amounts for what it sees. Those carry `guess: true`, show as "About 2 tbsp" in a quieter colour, and become the creator's once they return on the row. Unconfirmed ones publish as "As needed" unless "Use estimated amounts" is turned on in details (off at first), so a paid recipe never states a guess the creator hasn't agreed to. Amounts said in the voiceover or written on screen aren't guesses.
- 2026-12-22 (Claude): Split video Task 7, the last: every cut has a bar to drag it by (`filmstrip.tsx`; one gesture for scrubbing and bars, so close cuts leave the middle third of a piece for scrubbing, except the selected step's bar, which always has its full 44 pt); VoiceOver moves a cut by half a second; Unsplit asks "Merge with which step?" (`merge` in `src/lib/steps.ts`), with Undo for 6 seconds. A step merged into the intro hands its ingredients to the first step. The brief is finished and deleted; the `split-test` workflow stays, to score another model. Still to try on a phone: the whole flow with a real video, and dragging.
- 2026-12-22 (Claude): Added Task 8 to `docs/tasks/split-video.md`: hear the video's sound with AssemblyAI before the upload finishes (docs only, no code). Needs the owner's `ASSEMBLYAI_API_KEY`.
- 2026-12-22 (Claude): Split video Task 6: Salt splits the video. `read-frames.ts` reads a 200 px frame every half second while you write the recipe; the `split-video` function (`_shared/split-video.ts`) finds hard cuts (from the JPEGs' block averages, `_shared/jpeg.ts`, because decoding whole frames is too slow there), places or writes the steps, suggests ingredients, and reviews the number of steps (owner's second pass). Then `listen` has Mux write out the voiceover, finds where the instructing starts, and ends the intro there. Captions are made on request rather than in the `upload` action, and deleted once read (`attach` deletes any left over), so a published video never carries them. The app side is `split-for-me.ts`; steps you've touched stay, and it stops at Next. Not yet tried on a phone: `client_logs` area `split` has the time to read frames.
- 2026-12-22 (Claude): Split video Task 5: after picking a video, `create/recipe` ("Paste or write your recipe") comes before the chapters. `readRecipe` in the draft store fills steps with `start: null`; until Task 6 places them, each tap of Split gives the next one its place (that's also the fallback when the splitter fails). Leftover ingredients go on the first step there is. Close with text in the box and the draft opens on the box. The owner also asked for a second pass on the number of steps, using the transcript to find where the intro ends (in the brief).
- 2026-12-22 (Claude): Split video Task 4: the `read-recipe` function streams a pasted recipe as checked JSON lines (`_shared/read-recipe.ts`: prompt and checks, tested with the app; amounts not in the text are dropped). `_shared/ai.ts` is the only file that knows the model; `timing` uses it too. `scripts/split/read_recipe.ts` runs the real model on awkward texts through the `split-test` branch. g, kg, ml and l now show as decimals.
- 2026-12-22 (Claude): Split video: the owner said go on with Tasks 3 to 7, as a first pass creators fine-tune, and also wants ingredients suggested just from watching (in the brief). Task 3 done: a draft is `steps: { id, start, text, ingredients, timing, touched }[]` (`src/lib/steps.ts`), so moving a cut keeps its words; saved drafts convert on launch (persist version 1). A chapter's key while creating is its step's id.
- 2026-12-22 (Claude): Split video Task 2: the splitter test is done and waiting for the owner's decision, results in `docs/split-video-results.md` (92% of cuts with a written recipe; 81% without, and the step count is off too often). Test code in `scripts/split/`, run by the temporary `split-test` workflow. **Don't start Tasks 3 to 7 before the owner decides.** Still to come: the time a real phone takes to read frames, logged when a video is picked.
- 2026-12-22 (Claude): Split video Task 1 (`docs/tasks/split-video.md`): paid previews are the first 10 seconds, or half of a video under 20, with or without an intro. One rule, `supabase/functions/_shared/preview.ts`, used by the `play` action (Mux enforces it) and by the player and Home cards. Who can read step text hasn't changed. Edge Functions can be type-checked from a copy outside the repo: `npx deno check <function>/index.ts`.
- 2026-12-22 (Claude): Added the owner's brief `docs/tasks/split-video.md` for the next builder (docs only, no code).
- 2026-12-22 (Claude): Jest's limit is 30 s a test (`testTimeout`): on a slow machine the long cook test passed 5 s and failed the ones after it. New "fast lane" for small changes in `AGENTS.md`, after the owner asked for speed.
- 2026-12-22 (Claude): Tracker: new go-live blocker, remove test recipes posted from real accounts (docs only, no code).
- 2026-12-22 (Claude): Cook steps, the owner's notes: "Cook mode" centred on the phone in the header, "Step 3 of 6" above the words, Overview as tall as the ✕ (46 on iOS), Pause icon-only at the bottom right, no +1 min while a step waits (still in the Timers sheet and once it's done), and an animated swap between video and timer (Reanimated, video only scaled). `display` text on iOS sits about 13 pt higher in its line than on web, because its line height is under the font's own: where something sits close above it, give it a full line height as `TIME` does in `steps.tsx`. `Text`'s serif style also overrides top-margin classes.
- 2026-12-22 (Claude): Cook mode timer card redone after the owner's note that it looked unbalanced: square, centred, a large ring that empties. The video/timer card is sized in points: from `aspect-[…]` alone iOS made it narrower than its padding. `allowsVideoFrameAnalysis={false}` on every `VideoView` (iOS put its Live Text button on paused videos); do the same on new ones.
- 2026-12-22 (Claude): Cook mode: on a waiting step, the big video had no way back to the timer. Its own timer's pill (first in the row) now swaps back; other pills still open the Timers sheet.
- 2026-12-22 (Claude): Every `withSupabase` function refused signed-in people with 401 (subscribe, payouts, account, subscribers, notify, import-substack, timing): `ctx.userClaims` has the person's id as `id`, not `sub` (that's in `ctx.jwtClaims`). Fixed in all seven. Nothing type-checks the Edge Functions in CI, which would have caught it. The owner added `DEEPSEEK_API_KEY`; a failed timing read is now in `client_logs`. Checkout, payouts, account deletion and the subscriber list need a retest on the phone.
- 2026-12-22 (Claude): Cook mode Task 9, calendar and groceries. Migration `20261222190000_calendar_ready_at` (nullable `ready_at`, update granted). Without it a meal is ready at 9:00 AM, 12:30 PM or 7:00 PM (`src/lib/meals.ts`); moving an entry clears it. The add drawer greys days a slow recipe can't make for that meal; tapping one offers the earliest that works, saved with its time. Earlier work shows on its own day under "Get ahead" (my wording) and opens cook mode; nothing is stored, `planOf` in `features/calendar/entries.ts` works it out. Groceries count each ingredient on the day it goes in; an intro's ingredients count on the first day. Sample data has a 72-hour pizza. The owner's brief is done but for Task 10 (loud alarms, Lock Screen), which waits for an Apple developer account.
- 2026-12-22 (Claude): Cook mode Task 8, the schedule. `schedule()` in `src/lib/schedule.ts` is pure: it works out every possible start (waits' ranges, quiet hours 10:30 PM to 7:00 AM), then picks, backwards from the ready time when on time, forwards from now when late so later rests shrink first; steps off the longest path go into its rests. All the brief's test cases pass, plus 72 mixed ones. `src/lib/cook-plan.ts` applies it to a cook (over 2 hours only). Overview shows "Ready at …" and each step's time; a cook that would run into the night asks for "Set schedule" first (`schedule-view.tsx`). Agreed cooks keep `readyAt`, `pins` (moved starts) and `reminders` (what's next with no timer), which the notifications and the Continue bar read. My choices: someone already cooking within 3 hours of the end isn't told to wait for morning; 15-minute nudges; the first work on a long recipe fixes its ready time, so "Instead of 7:00 PM" means something.
- 2026-12-22 (Claude): Cook mode Task 7, the Continue cooking bar (`features/cook/continue-bar.tsx`, root layout; which cook it's about: `barCook` in `src/lib/cook-bar.ts`). Shows on Home, Calendar and Profile. A timer counts within its last hour (or done, up to 3 hours); a longer wait doesn't hold the bar all night, so then the 3-hours-since-open rule decides. The soonest timer wins over the cook last open. Pages under it use `useTabBarClearance()` from `src/lib/layout.ts` (replaces `TAB_BAR_CLEARANCE`), toasts too. My choice, the owner can change it: the recipe's title on a second line.
- 2026-12-22 (Claude): Cook mode Task 6, notifications (`expo-notifications`, local only). `src/lib/notices.ts` compares what the phone has scheduled with the running timers after every change to a cook, so pause, +1 min, finishing early and Stop cooking need no code of their own; `CookNotices` sits in the root layout (nothing on web). Permission is asked at the first timer. With the app open the notification stays silent, as the alarm rings. A tap goes through `useOpenCook` (`src/lib/open-cook.ts`), which opens or moves cook mode to that step; the Continue bar will use it too. On-time delivery with the app closed needs a real phone; it plays the phone's normal notification sound once.
- 2026-12-22 (Claude): Cook mode Task 5, timers. Logic in `src/lib/timers.ts` (pure and tested), parts in `features/cook/{steps,timer-pill,timers-sheet,alarm}.tsx`. `CookAlarm` sits in the root layout and loops `assets/sounds/timer.wav` with `expo-audio` (plays on silent) until a finished timer is tapped, or 2 minutes. Next in a recipe with timing goes to the next step that can start, else back to the timer; without timing nothing changed. "Skip timer" sits on the video where the clip's time was. Tests play the focaccia start to finish. The alarm sound, silent mode and pulse not yet tried on a phone; with the app closed nothing rings until Task 6.
- 2026-12-22 (Claude): Cook mode Task 4: the `timing` Edge Function reads captions with DeepSeek (`deepseek-flash`, JSON, thinking off); prompt and checks in `supabase/functions/_shared/timing.ts`. A wait nobody stated is 0, which is what the details screen asks about ("How long after the last fold?"). Without the key, or on any failure, every step is null and publishing goes on. Details lists timed steps (`timing-section.tsx`), tap to edit; what you change stays yours when captions are read again. **Needs the owner:** the Supabase function secret `DEEPSEEK_API_KEY`; the real model's answers are untested until then (the preview uses a small stand-in).
- 2026-12-22 (Claude): Cook mode Task 3: `chapters.timing` (nullable jsonb, migration `20261222173000`), type `Timing`, helpers in `src/lib/timing.ts` (total time as a critical path, "1 h 5 min"). Null timing changes nothing. Sample data has a focaccia (four folds, a prep step that needs nothing); the Overview shows the total when there's timing.
- 2026-12-22 (Claude): Cook mode Task 2: `/cook/[id]` opens on the Overview (`features/cook/overview.tsx`; `cook.tsx` holds the three views, `steps.tsx` the player). Intro loops silent until tapped, a still when there's no intro, only the title once started; ingredients include the intro's; Start over and Stop cooking live there; the resume alert and the recipe sheet are gone. Step stills come from the video function's `stills` action (time inside the signed params, `watchable` checked), each with its own cache key. Total time waits for Task 3's data. Real stills not yet seen on a phone.
- 2026-12-22 (Claude): Cook mode and time, the owner's brief (10 tasks, in the claim; each ships on its own). Task 1 done: cooks are saved in `src/lib/cooks.ts` (one record per recipe: step, repeats done, servings, finished steps, timers with end times, ready time), with no expiry; steps are chapter positions. A cook ends on Add a photo, Skip or starting over, not on Done, and the finish screen has "Back to steps".
- 2026-12-22 (Claude): Ingredients: one way to edit. Tapping a row puts it in the field as text and dims it on the list; return replaces it, an emptied line removes it, tapping another row finishes the first. The amount editor (number field, unit chips, trash) is gone; only the unit question for a bare number ("2 pasta") remains.
- 2026-12-22 (Claude): Chapter words: pulling down drags the keyboard away (`keyboardDismissMode="interactive"`, as on details), and a keyboard that goes away ends describing like Done, unless an ingredient's amount is open or still needs a unit.
- 2026-12-22 (Claude): "Delete Step N" on the chapters screen is now "Unsplit" (it joins the step to the one before; the joined step's own words no longer show).
- 2026-12-22 (Claude): Chapters video full screen (`features/create/expandable-video.tsx`, Reanimated): a clipping box grows from the card, the native video inside is only scaled (resizing it under LayoutAnimation made it jump to the corner); drag down or the button springs it back. Film strip: when a drag slows under 70 pt/s or rests 140 ms it stretches 6x around the playhead (haptic), back to normal over 900 pt/s or on release. Checked by `e2e/motion.spec.ts`. Jest uses `test/reanimated.ts` (Reanimated's own mock doesn't load there). Not yet tried on a phone.
- 2026-12-22 (Claude): New recipe uses the shared `PlayBadge` when paused, on the chapters video and the details preview (which showed nothing before). The owner keeps the demo recipes and deletes their own test videos to stay under Mux's 10.
- 2026-12-22 (Claude): Uploads failed because the Mux free plan holds 10 videos: 8 belong to recipes (6 demo, 2 the owner's), the rest were videos picked and closed. Closing now deletes a finished upload (`discard` in the video function), and when Mux says it's full the function clears the caller's own unlinked videos older than 10 minutes and tries once more, else answers 507 "Video storage is full". Client logs now carry the server's message. Still open: 2 free places until demo videos go or the Mux plan is upgraded (the owner's call).
- 2026-12-22 (Claude): Chapters header buttons are 44 tall (Button `bar`, IconButton `bar`), both without iOS's shared glass.
- 2026-12-22 (Claude): The chapters ✕ is a dark icon on our light glass circle in both modes; iOS's own header glass is off for it (`hidesSharedBackground`), since it can turn light under a light icon. The web preview doesn't draw that glass, so check header buttons on a phone.
- 2026-12-22 (Claude): Leaving a recipe in the making: the chapters header has an ✕ instead of back, and it's the only way out (swipe back off on `create`, Android back swallowed). Closing saves a draft on the phone (`src/lib/drafts.ts`: record in AsyncStorage, video moved to documents/drafts; not synced between phones) and says so with the new `toast()` (`ToastHost` at the root). A video with nothing done to it isn't kept. Drafts lead "Your recipes" on Profile (`draft-tile.tsx`): tap to carry on, ⋯ to delete; carrying on uploads the video again. Not covered: the app being closed mid-edit (nothing is saved until ✕). Not yet tried on a phone.
- 2026-12-22 (Claude): The divider above "Add another" belongs to that pinned field, not to the last ingredient, so it stays put while rows scroll.
- 2026-12-22 (Claude): Took Split out of describing (the owner's call): only Next or Done there; splitting happens on the main view, with the film strip.
- 2026-12-22 (Claude): Chapter words: the description and ingredient rows scroll together (`ChapterFields` in `ingredient-list.tsx`); the add field, unit question and amount editor stay pinned under them. The description is never cut to one line any more, and the video's least height is 25% of the screen whichever field you're in.
- 2026-12-22 (Claude): Chapters screen: watching and describing are now one layout. The video is always a 2:3 card, and the chapter's name, description (heading size) and ingredients are the same mounted fields in both; tapping into them only hides the film strip and header to make room for the keyboard. While watching, the words area has one height (188), so the video doesn't resize from chapter to chapter. A full screen button in the card's corner (our own, not the system player) shows the whole frame, uncropped. Tapping the words now describes the chapter you tapped, rather than jumping to an earlier one without words; Split and both Next buttons still go to the first missing one.
- 2026-12-22 (Claude): Cook mode servings: `serves` moved from the Full recipe sheet up to `Cook`, so step amounts scale too; saved with your place for resuming (Start over resets it). Amounts written inside a step's sentence don't scale.
- 2026-12-22 (Claude): Cook mode: sound still goes off after two plays, and each new step brings it back unless you muted it yourself (turning it back on yourself still keeps it on); only the front player is heard. Closing part-way keeps your step on the phone (`features/cook/place.ts`, 48 hours, forgotten when you finish): next time it opens on that step, paused, with a native alert, Start over or Resume.
- 2026-12-22 (Claude): Publish goes to Home at once and scrolls to the post. `publishPost` in `src/data/pending.ts` saves the recipe, waits for the upload and links the video in the background; Try again carries on from the step that failed; if chapters can't be saved the recipe is taken back. The uploading card is feed-sized: blurred middle frame, "Uploading…" and percent in a bar over a thin white strip (`ProgressBar strip`). A finished upload no longer opens the recipe; you land on Home either way. The subscriber email now goes out once the video is linked (before, it could arrive before anyone could watch).
- 2026-12-22 (Claude): Ingredients, option A (the owner's pick): `features/create/ingredient-list.tsx`, parser in `@/lib/ingredients` (units normalised, trailing amounts, words, ranges take the larger number). The draft holds rows, not text. Differences from the prototype: the unit question and amount editor sit at the bottom where the field is, so the keyboard never hides them, and unit choices scroll sideways. While adding ingredients the description shows one line and the video may shrink to 20% of the screen. Not yet tried on a phone: return, paste and backspace with the iOS keyboard.
- 2026-12-22 (Claude): Describing a chapter: the video card is never shorter than 26% of the screen; the description (up to 4 lines) and ingredients scroll inside themselves once the room runs out. The video starts right under the status bar (the header is hidden there) and "Video has an introduction" sits beside the chapter's name. Ingredient entry format: options in `prototypes/ingredients`, owner to pick before it's built.
- 2026-12-22 (Claude): Film strip: chapter pieces, track and playhead are all pinned to the bottom at 48 high, so their edges line up; the playhead no longer runs into the chapter name.
- 2026-12-22 (Claude): Creation tweaks: the video keeps playing while you describe a chapter (from that chapter's start if needed); tapping it toggles play; Split (with the timecode) is in the composer too. Film strip: a full-width track behind it, chapters as separate rounded pieces 4 apart, selection outlined over the whole piece. Details: no description field (the published description is the intro's sentence), tapping the preview toggles play, the title's return key says Done, and dragging down on the page pulls the keyboard down (`keyboardDismissMode="interactive"`).
- 2026-12-22 (Claude): Chapters: after a split the composer opens the first chapter before the split still without words, else the chapter the split just started (fixes the intro reopening after it had text). Tapping the panel also starts at an earlier undescribed chapter. In the composer, the button reads Next while a chapter up to the last split still needs words (`firstUndescribedUpTo`, `describeAfterSplit` in `@/lib/chapters`), then Done.
- 2026-12-22 (Claude): Describing a chapter: the video is a 2:3 card centred above the field (as tall as the room left), and the description is typed at the heading size cook-along mode uses.
- 2026-12-21 (Claude): Home cards of your own recipes have a ⋯ (plain `Menu`) in place of Follow: Edit details opens the edit sheet through `@/lib/edit-flow` (`EditFlow` mounted at the root, beside `CommentsFlow`); Delete recipe confirms, as in the player.
- 2026-12-21 (Claude): Grocery list motion: ticking strikes the name through left to right (260 ms), then the line glides to the bottom while the rest close up (FLIP by row index in `Moving`); a released drag settles into its place before the order changes.
- 2026-12-21 (Claude): Home cards show the comment count even at 0, like the like count.
- 2026-12-21 (Claude): Calendar page header (title, counts and its line) stays put above the scrolling page; the grocery header pins right under it (overlay inside the scroll area, shown once its in-page copy reaches the top). Note: the 2026-12-21 merge of main into feature/backend brought back older AGENTS.md, docs/README.md and docs/handoff.md; restored from feature/backend.
- 2026-12-21 (Claude): Week view: each day's weekday and date sit centred at the top of its container (weekday over date). Gallery: the plus tile (opens the system video picker) is back as the first tile of the real library grid, and shows above the empty-library line too.
- 2026-12-21 (Claude): The "Subscribe to … to add this" bar sits 12 above the tab bar (`tabBarTop` in `@/lib/layout`, shared with the tab bar), slides up from below the screen, and slides back down after 5 s or when swiped down.
- 2026-12-21 (Claude): Owner tweaks: tabs' chosen pill slides between options (spring; instant with reduced motion; measured per option, so it fits `menu` rows too). Week view shows 2.5 days; meal sections have room above their label. Anytime is a collapsible row (closed to start). Grocery header: title with "N to get" under it, "Shopping for" as a value-with-chevron menu on the right (`Segmented look="menu"`: iOS's pop-up; elsewhere a tap moves to the next choice). Today is primary while today is out of view and disabled when it's showing. Less space under Week/Month; room above the month's weekday letters.
- 2026-12-21 (Claude): Owner tweaks: chosen tab is a step darker than its track (light `secondary` on `surface`; dark `background` on `secondary`). Week view: each day is a rounded container (`secondary/40`) with meal labels inside and cards without the meal; every container shares the tallest day's height, from one card up to 1.75 cards, after which a day scrolls inside its container. Calendar on its own rounded `surface` panel (12 from the edges); full-bleed dividers under the page title and above the grocery list. Tab bar taps now slide to the page like a swipe (`slideTo` in `@/lib/tab-motion`), since all pages are mounted at launch.
- 2026-12-21 (Claude): Owner tweaks: tabs (`SegmentedPills`) in light mode are a white (`surface`) track with the chosen tab dark (`action`, `on-action` text); dark mode unchanged. The grocery header now pins as its own copy outside the page's scroll view (below the status bar, shown once the in-page header reaches it), because inside the scroll view iOS's scroll-edge blur blurred it; a 24pt fade under it softens the lines scrolling beneath.
- 2026-12-21 (Claude): Creator tools Task 5, Substack bridge. Tables `substack_bridges` (one per creator: first import, end = +90 days, never extended) and `linked_memberships` (lowercase emails; only the creator reads theirs; only the function writes). `private.linked_to(creator)` (caller's verified auth email on an unexpired row) is now part of `private.can_watch`, so the calendar insert rule and video access follow it. `public.my_linked_memberships()` gives the app `useMe.linked` (creator → end); `canWatch` and `linkedUntil` use it; linked fans get no gold subscriber look. `import-substack` (creator with payouts only; keeps paid/founding/monthly/yearly/annual rows, skips free/comp/gift; deletes fans missing from a re-upload; counts found/already on salt/added/removed) with logic in `_shared/substack.ts` (Jest-tested; the sample source imports it too). App: `/import` (`ImportScreen`, system file picker via expo-file-system `File.pickFileAsync`), Profile row "Import paying fans" when payouts are set up, creator page "Member via Substack" + "Free on salt until …".
- 2026-12-21 (Claude): Calendar polish from the owner: `Segmented` is our pill tabs on every platform now (bigger: 40 high, body text); iOS's own control only for `look="menu"`. Week/Month on their own row; date header (heading size, month of the view) with Today for both views; months swipe in a native pager (`month-pager.tsx`, web shows one page); empty days as tall as a card, solid border, `secondary/40` fill; Anytime set off by a subtle line; card titles regular weight with the meal tight above, creator avatar on the cover; grocery list: no "Shopping for" label, no recipe names, header pinned (ScrollView `stickyHeaderIndices`), press-and-hold to drag lines into your own order (kept on the phone, `useTicks.order`). **Open:** the `supabase-deploy` workflow's `SUPABASE_ACCESS_TOKEN` is now refused ("Invalid access token"); the `recipe_emails` migration went in through the connector, but the `notify` and `unsubscribe` functions aren't deployed until the owner replaces that GitHub secret.
- 2026-12-21 (Claude): Creator tools Task 4, new-recipe emails. Tables `email_prefs` (own rows), `recipe_emails` (server only; one row per emailed recipe, claimed before sending so a retry or double tap sends nothing), `profiles.email_on_publish`. Functions `notify` (POST { recipeId }, creator only; Resend batch API in 100s; with no `RESEND_API_KEY` it logs "would email N" without addresses; cover is a 60-day signed Mux thumbnail; link `salt://recipe/<id>`) and `unsubscribe` (GET ?t=, HMAC-signed with `UNSUBSCRIBE_SECRET` or the project secret key; Supabase serves function pages as plain text, so the confirmation is text, not HTML). Logic in `_shared/notify.ts` (Jest-tested). App: `Toggle` in `@/ui` (native Switch), toggle above Publish (only with subscribers), `/emails` (`EmailsScreen`), `useMe.emailsOff`/`setRecipeEmails`, `setPricing` renamed `setSettings`. Tests now share the app's query cache (`test/render.tsx` clears it per render), so the store's cache updates show in tests as in the app. Note: Resend's test sender only delivers to the Resend account's own address until salt has a domain; email apps may not open `salt://` links.
- 2026-12-20 (Claude): Creator tools Task 3. `subscribers` Edge Function (GET, own subscribers only, emails via admin auth; `?format=csv`); its logic and CSV in `_shared/subscribers.ts` (Jest-tested: header, quoting, formula defusing, never another creator's list). The app imports that file for sample-mode CSV (`src/data/recipes.ts`). `/subscribers` (`SubscribersScreen`), Profile Account row under Earnings when you have recipes. iOS exports a real `.csv` file through the share sheet; elsewhere the text. **Privacy:** added a sentence to `docs/legal/privacy.md` (creators see subscribers' names and emails); owner to copy it into the published Claude Doc. Sample: ME has 3 sample subscribers on the page but `subscribers: 0` on the profile (kept so other tests and screenshots don't change).
- 2026-12-20 (Claude): Creator tools Task 2, founding creator fee. **Owner: to make someone a founding creator, run in the Supabase SQL editor `select private.make_founding('<creator id>', '2027-12-31');`** (0% until that day, 10% from the next). Columns `profiles.fee_percent` (0–10, default 10) and `fee_until`, no update grant for creators. `subscribe` uses `effectiveFee` (`_shared/pricing.ts`; the app's copy is in `@/lib/pricing`). `fee-reset` function, run daily 07:17 UTC by pg_cron (`founding-fee-reset`), sets `application_fee_percent` 10 on an expired founder's Stripe subscriptions, then their `fee_percent` to 10; it only applies fees already due, so it needs no auth. Profile fee columns are readable by everyone (profiles are public), not just the creator.
- 2026-12-20 (Claude): Creator tools Task 1 (doc https://claude.ai/artifact/KtAxc5DHmiKwjdmXaAczs7): `profiles.trial_days` (0/7/14, creators may update), `public.past_subscriptions` (every fan–creator pair that ever subscribed, written by `subscribe` and `syncSubscription`, backfilled; fans read their own → `useMe.subscribedBefore`). `subscribe` sets `subscription_data.trial_period_days` via `_shared/pricing.ts` `trialDaysFor` (Jest-tested). App: `@/lib/pricing` (YEAR_IN_MONTHS shared with the subscribe page, `parsePrice`), `useMe.setPricing`, Earnings Price section + `PriceSheet`, `Section` moved to `settings-row.tsx`, `SettingsRow` without `onPress` is a read-only row, `Segmented look="menu"` (iOS pop-up button).
- 2026-12-20 (Claude): Meal calendar PRD steps 2–6 in the app. Data: `calendar_entries` (migration 20261221034425; saves copied to Anytime), `useMe.calendar` with `addToCalendar` (returns the entry id at once; the database id follows), `planEntry`, `removeEntry`. `@/lib/calendar-flow` (store + `addToCalendar(recipe)` → locked / open / added). `src/features/calendar/`: `CalendarFlow` at the root (add drawer + Subscribe bar), `CalendarTab` (route `(tabs)/calendar`, replaces Saves in the pager and tab bar), `GroceryList` (ticks persisted in AsyncStorage `salt.grocery-ticks`). New in `@/ui`: `Segmented` (native on iOS), `CalendarGlyph`, `CalendarPageGlyph`, `subscriber` tokens and text tone. Then Saves removed: screens, bar, drawer, folders code, and (migration 20261221042314, after the app stopped reading them) the `saves`, `folders`, `folder_items` tables and `recipes.saves_count`. `public.bump_count` still has an unused `saves` branch; harmless. Native checks to do on a phone: the segmented pickers, the drawer's week paging inside the sheet, the long-press action sheet.
- 2026-12-20 (Claude): Meal calendar PRD (Claude Doc CuE9jRUhik9wufM34BaKa1) step 1: prototype `prototypes/calendar/` (artifact 265115be…, recorded in CLAUDE.md). Defaults taken for its open questions, all in the prototype for review: week starts Sunday; "This week" = the next 7 days; Shopping for starts on Next 3 days; Anytime stays off the grocery list; a free recipe made paid follows the lapsed-subscription rule; subscriber look = gold border, creator avatar and "Subscriber" badge, gold mini cards and tags. Next (after approval): data (calendar_entries + migration), then the app steps in the PRD's order.

- 2026-12-20 (Claude): Subscribe page: close top left; photo, name and line share one 12 gap.

- 2026-12-20 (Claude): Paywall carries over from a Home card into the full player (`already`: starts fully blurred and shown when the borrowed video arrives at the paid mark).

- 2026-12-20 (Claude): Tab pages all drawn at launch (`lazy: false`): the first swipe into Saves on a fresh start loaded it mid-swipe and the pager settled past it. Until first visited (`useVisited` in `@/lib/first-visit`), Saves and Profile show only fixed parts and skeletons (`SavesTab`, `ProfileTab`) and fetch nothing; the gallery already waited. If it still overshoots, next suspect is the invisible tabs header.

- 2026-12-20 (Claude): Profile ⋯: page-coloured ring removed (owner); just the native bordered button with its centre on the photo's edge.

- 2026-12-20 (Claude): Tab pager gets `initialLayout` (window size): on a fresh start a page drawn before the pager measured itself took its content's width, so swiping to Saves overran into the gap.

- 2026-12-20 (Claude): Profile ⋯: native bordered button tinted with our text colour (`tint`), on a 48 page-coloured disc whose centre is on the photo's edge at 45°. Tab pages not loaded yet show the page colour as a rounded card (`lazyPlaceholder`) instead of the dark gap.

- 2026-12-20 (Claude): Tab pages are rounded cards (55 corner, continuous) that drift 12 apart while swiping over a dark gap (`screenLayout` + `useTabAnimation`, like Instagram). + (Home and Profile) slides to the gallery: instant hop to Home, then a one-page animated jump (`goToGallery`, `useTabMotion` turns `animationEnabled` on briefly). Native ⋯ on Profile uses the bordered system style (glass stayed put inside scrolling content); `glass` prop on Menu for floating use.

- 2026-12-20 (Claude): Native ⋯ (Menu `variant="native"`) now lives in a fixed 48 Host; with matchContents it reported a wide frame and drew centred under the profile photo.

- 2026-12-20 (Claude): Code health pass (assessment: tidy, no refactor needed). Hygiene: `useReducedMotion()` in `@/ui` (cached, follows changes) replaces eight one-off async checks; `timecode` from `@/lib/chapters` replaces two copies; `iconInset` no longer exported; expo-device removed (budget 43).

- 2026-12-20 (Claude): Profile ⋯ is the system glass button (Menu `variant="native"`), pinned to the photo's bottom-right; "Upload profile picture" (expo-image-picker square crop to the new public `avatars` bucket, own-folder RLS, `photo_url`; `useMe.setPhoto`). Paywall: creator avatar on top, "Subscribe for more", Go to page (secondary) + Subscribe (primary). Tabs get an invisible native header (transparent, no title/back) so swipe-back fades the back button in place: check Home's + and search and the gallery's Next still take taps. Subscribe page: centred creator block (20/8), up to five of their recipes floating (square, tilted, length pill, gentle drift; still with Reduce Motion), native close.

- 2026-12-20 (Claude): Profile header centred (photo with the ⋯ as a corner badge, name, On salt since, bio, stats each centred; 20 between groups, 8 within); the + tile is `secondary` in light, `surface` in dark. Tab pager: `animationEnabled: false` (taps switch at once, swipes still slide); an animated jump across pages (Profile's + to the gallery) left Home blank on iOS. Not verified on device.

- 2026-12-20 (Claude): Collection page: sans title (`useSansHeaderTitle`), ⋯ in the header to Rename (NameSheet) or Delete (Alert); migration `folder_rename` grants update(name). Save drawer: the Saves page's cards (`collection-card.tsx`, shared) in a horizontal row, tap to toggle (check badge), New names one in the same drawer with Cancel (`NameForm`); "folder" wording is now "collection". Start cooking pauses the player and resumes on return. Comments sheet: content held to the sheet's width so comments wrap (SwiftUI ScrollView didn't constrain it), 8 more above the first / below the last. Home card: comment button with count, opens the comments sheet (`CommentsFlow` at the root, `@/lib/comments-flow`). Sheets drop the home-indicator padding while the keyboard is up. Tests: local lucide mocks removed (the shared proxy covers every icon). Open: back button slides with the page on swipe-back to a tab (UIKit hides the bar with the outgoing page because tabs have no native header); owner to choose a fix.

- 2026-12-20 (Claude): Home: only cards at least half on screen play (`onViewableItemsChanged`, `active` prop); `windowSize={3}` lets cards about a screen away unmount, so their video starts over (Instagram-style); paid cards no longer hit the paywall off screen. Player tap zones now fifths. `PlayBadge` in `@/ui` (player, cook): disc then glyph come into focus on pause, reverse on play. Blur is now `filter: blur` on the content itself (RN 0.88 iOS; `blurBy` in swap.tsx), so Swap and PlayBadge blur only their own drawing, never the video behind (the old BlurView overlay drew a blurred rectangle). Salt Picks easing: `1 - (1-t)^4 (1 + (4-lead) t)`, long tail. Paywall copy: title "Subscribe to see more", line "The full video is only available for paid subscribers of <creator>." (8 between, 24 to the button). Open: an icon above the paywall words (owner choosing).

- 2026-12-20 (Claude): Paywall fix: a non-subscriber's video is the intro only (Mux), which ends a moment before the paid mark, so the player just stopped (play icon). `useClip` now reports `ended`; the player is gated at the mark (-0.3 s) or when the video ends. Paywall moved to `@/ui` (`Paywall({ price, onSubscribe })`, wraps OnVideo). Home cards for locked recipes play the intro once (no loop), then show the same paywall.

- 2026-12-20 (Claude): Salt Picks head-to-banner timing: every part eases in (`eased()` Hermite curves, leaving at scroll speed where it was riding along, settling at slope 0); the title starts 24 after the claw (`TITLE_LAG`) and lands last.

- 2026-12-20 (Claude): Haptics (expo-haptics; categories in design-system section 8; Buttons by variant, rail, tabs, checkbox, cook, player tap zones, deletes, publish; like = medium + 10 soft taps over 480 ms from HeartBurst). `Swap` animates height changes (LayoutAnimation) so lines above glide. Tests now run on a 393x852 screen (`Dimensions.set` in test/setup). Paywall verified on web (paid demo recipes: Salt onigiri, Tandoor lavash, Crispy fried chicken cutlet); owner couldn't see it on device; open question.

- 2026-12-20 (Claude): Last cook step now loops (`useClip` restarts the range on `playToEnd`: the video ended before the near-end check fired). Cook timestamp moved bottom left. Player: tap left third = previous chapter, right third = next (none past the last), middle = pause; also as accessibility actions.

- 2026-12-20 (Claude): Pressed state for Button and IconButton (`usePressed` in `src/ui/press.ts`: scale 0.97 + `scrim/10` overlay; my choice, owner to review). Tall sheets, take 2: on iOS the content now sits in SwiftUI's own ScrollView (`sheet-body.ios.tsx`), with the grabber pinned above it; an RN ScrollView inside the SwiftUI sheet lost its drags to the sheet. Android/web keep the RN ScrollView (`sheet-body.tsx`). Not verified on device.

- 2026-12-20 (Claude): Sheets: tall sheets now scroll on iOS (the SwiftUI sheet sized RNHostView to its content; `sheet-fill.ios.ts` adds `frame(maxHeight: .infinity)`). Grabber is ours on every sheet (system one hidden; it can't be moved): 36x5 `surface-strong`, 10 from the top, 16 to content.

- 2026-12-20 (Claude): Exact step starts: `useClip` now seeks absolutely (`currentTime =`, exact tolerance by default) instead of `seekBy(from - time)`, which landed early because the video kept playing between reading the time and seeking; looping steps check time every 0.05 s and loop 0.08 s before the end. Back/Next always seek the incoming player to the step start (it kept its old spot when its slot already held that step). Cook mode: step time (m:ss / m:ss) beside the mute button.

- 2026-12-19 (Claude): Cook mode: tap the video to pause/play; two players take turns so Back/Next crossfade the video (the back one waits at the next step); `useClip` now counts range plays (`loops`) and follows `muted`, and after two plays of a step the sound goes off (mute button bottom right of the video, SF speaker symbols; unmuting keeps the sound on); step words slide sideways (`Swap` in `@/ui`, shared with the player's step line); edge fades instead of hard cuts; Back/Next are lg. Player: Start cooking 18 more above the title (optical match to the gap under it); rail counts 6 closer to their glyphs.

- 2026-12-19 (Claude): Player: Start cooking above the title, lock icon on paid recipes. Paywall redone: at the end of the free intro the video blurs heavily (expo-blur, 90) and dims (scrim 45%) as it pauses, no play button, then "This video is paid" / "Subscribe to see more" / Subscribe · $x/month. "Watch the intro again" removed per the owner's spec.

- 2026-12-19 (Claude): Swipe down fix, take 2: iOS reads zoom-dismissal bounds only when the screen opens, so switching them per page did nothing. Now fixed from open to the left edge (`maxX: 28`, the edge swipe back); a swipe down on the first video is ours (RNGH pan, follows the finger, then `router.back()` zooms into the card); elsewhere swipe down is the feed's. Home hero: the claw is drawn by the banner layer and shrinks/drifts into the banner claw over the first 90 of scroll; optical spacing (18 under the claw, -3 under the title's line); landed banner title drops 4 (caps sit high in their line).

- 2026-12-19 (Claude): Player: from the second video on, the zoom's swipe-down-to-close is switched off (`usePreventZoomTransitionDismissal`) so swipe down reaches the previous video; on the first it still shrinks back into the card. Cook mode: slides up full screen (`fullScreenModal`); chapter bars on the video; Next/Back blur (expo-blur overlay), fade and slide the words; Close and Full recipe are system glass buttons (`NativeIconButton` in `@/ui`, SF Symbols xmark / doc.text).

- 2026-12-19 (Claude): Opening a recipe from Home hands the card's expo-video player to the full player (`useClip` `borrow`, via `useNowPlaying.startAt.player`), so nothing reloads or seeks; settings are restored when the player closes. Android may show a blank card after (one surface per player): check there. Home heads: banner layer clipped to the list (a pushed banner drew over the top bar), claw drawn on its own in the banner, hero bottom padding 8.

- 2026-12-19 (Claude): Player sideways swipe now follows the finger (slides and shrinks to 0.85 over the scrim); release finishes (back / creator) or springs back. Not seen on device yet.

- 2026-12-19 (Claude): Reverted the off-screen pause (every Home card loops again; the pause made opening a recipe stall on its poster). Home heads: only the first section has the hero head (claw, 16, title, 8, line); later sections open with just their banner (no claw). Banners left-aligned; the hero title shrinks and drifts left to land after the claw. Profile: "On salt since" in body size; the full-width + tile has radius md like New collection.

- 2026-12-19 (Claude): Fix: Home videos flickered and restarted. Off-screen cards now pause (player stays loaded) instead of unmounting, and section heads no longer count as the on-screen item.

- 2026-12-19 (Claude): Home section heads (owner's design): centred, claw 96, 8 between claw, title and line. The title shrinks and drifts into the banner; the banner claw fades in once it lands. Native not yet seen on device. Prototype `prototypes/home` still shows the previous head.

- 2026-12-19 (Claude): Accessibility pass: loading skeletons now have role progressbar; a11y checks added for collection cards and the Home error state (every screen now has one). Tidy: removed unused `uploaded()` from draft-store and the `GRID_GAP` export. Autonomous queue done.

- 2026-12-19 (Claude): Home plays only the card most on screen (viewability ≥ 60%); other cards show their poster with no player mounted.

- 2026-12-19 (Claude): Mux leftovers: `video` function `sweep` deletes the caller's own unlinked assets older than an hour; the app calls it on sign-in / app start (`sweepUploads`). Lists all assets each time (fine at our size; revisit past a few hundred). Dashboard refreshed (datasets/progress v27).

- 2026-12-19 (Claude): Publish no longer waits for the upload. `publishRecipe` links a finished
  upload; a running one is handed off (`handOffUpload` in the draft store → `finishUpload` in
  `src/data/pending.ts`), which tracks progress, links it with `attachVideo` when it lands and
  refreshes. Until then the recipe shows only to its creator (`list()` hides video-less recipes
  from others) as `UploadingCard` on Home (small, faded, progress; Try again on failure) and a
  faded tile with a bar on Profile. Lives for this run of the app: if the app is killed mid-upload
  the recipe stays video-less (only its creator sees it) and needs deleting. `ProgressBar` in `@/ui`.

- 2026-12-19 (Claude): Saves collections are cards (owner picked "mosaic"): 2×2 mosaic of the first four recipes' posters, name, count; + New collection as a card.

- 2026-12-19 (Claude): Profile ⋯ moved in line with the name (top padding 52 keeps the name in place); + runs full width inside the margins while you have no recipes. Saves title moved down to the Profile name's height (insets + 68) with its counts in body muted, 4 under it.

- 2026-12-19 (Claude): feed card → player uses Apple's zoom transition (`Link.AppleZoom`, iOS 18+; a plain push elsewhere; Jest draws its child), and the player starts where the card's video was (`useNowPlaying.startAt`, `useClip({ start })`). The card's media is now a link (role link).

- 2026-12-19 (Claude): Home section heads + pinned banners (`features/home/section-heads.tsx`): positions come from measured head and card heights (`onLayout`, cards not yet drawn estimated at width × 1.25 + 190); all motion is interpolated from one native-driven scroll value.

- 2026-12-19 (Claude): correction: commit 2700277 said swipe-left-to-creator and full-screen
  back were in, but a failed shell step meant only the pager removal landed. Now: iOS's
  full-screen back swipe on the player fought the vertical feed pager (started, then snapped
  back), so `RecipeFeed` has its own RNGH pan (left edge excluded, decided on release:
  `sidewaysSwipe`): right goes back, left pushes the creator; `creator/[id]` keeps the native
  full-screen back swipe. Jest: GestureDetector is mocked to draw its child; tests render inside
  GestureHandlerRootView. Also: step text expand/collapse animates (LayoutAnimation), heart
  burst 21 hearts, feed card action row 6 lower on iOS.

- 2026-12-19 (Claude): deleting your recipe leaves the player at once; `useDeleteRecipe` removes it from cached feed/recipes/creator lists optimistically and restores them if the delete fails.

- 2026-12-19 (Claude): swipe-back fixed by removing the horizontal recipe pager (its pager view
  took every sideways swipe, so `fullScreenGestureEnabled` only worked from the edge).
  `/recipe/[id]` is one screen again (`RecipeFeed`); a leftward-only RNGH pan pushes
  `/creator/<creator on screen>`; `recipe/[id]` and `creator/[id]` both use iOS's full-screen
  back gesture, so swiping right anywhere goes back, following the finger.

- 2026-12-19 (Claude): liked hearts are `like` red (new token, #E5343F / #FF4752) and fire `HeartBurst` (7 filled hearts arcing left and fading; RN Animated, native driver).

- 2026-12-19 (Claude): iOS menu items use SF Symbols (`MenuItem.symbol`): our PNG icons came out at their pixel size (too big) and didn't turn red on destructive items. Feed card rows evened out on iOS (title gets +6 above, -16 below: Instrument Serif sits low in its line box on iOS; measured from the owner's screenshot).

- 2026-12-19 (Claude): Home section headlines built as the owner approved in the prototype (`SectionHead` in home-screen: claw 64, title over subtitle 2 apart; sticky grey bar removed).

- 2026-12-19 (Claude): tap the step text in the player to show it in full / two lines. Home
  prototype: owner picked "serif headline + claw" for Salt picks / New on salt; mocked in the
  prototype (subtitles "Chosen by us this week" / "Fresh from creators"), waiting for approval
  before building. The Home prototype's dark mode is now explicit rules (no light-dark()).

- 2026-12-19 (Claude): delete your own comments (⋯ in the comments sheet, confirm, no edit;
  `Comment.userId`, `deleteComment`; RLS already allowed it). Creator page header centred on two
  spacing values (20 between groups, 8 inside). Test leak fixed: Alert button presses must be
  `await act(async ...)` or later tests in the file render nothing.

- 2026-12-19 (Claude): ⋯ on your own recipe moved into the side rail (native trigger drawn by
  SwiftUI, styled like the rail icons; the RN-drawn trigger never received taps on a phone, same
  fix for Profile). Rail bottom-aligned with the creator row (creator moved into the left column).
  Swipe right anywhere on the player goes back (`fullScreenGestureEnabled` on `recipe/[id]`).
  Video credits removed from the UI at the owner's request; **launch blocker** added to the
  tracker: remove demo recipes and their Mux videos before any public release.

- 2026-12-19 (Claude): grids use exact point widths (`useTileWidth` in `@/ui`): percent widths plus the 2pt gap overflowed a 393pt phone by about 1pt, so Saves (and possibly profile, gallery, creator) wrapped to one column on iPhone while the web check looked fine. The chapters screen no longer shows upload progress; only a failed upload shows (tap to retry). Publish still waits with its own progress.
- 2026-12-19 (Claude): **Follow drawer.** Every Follow button now goes through `useFollow` (`src/lib/follow-flow.ts`): it follows at once, then `FollowFlow` (`features/creator/follow-flow.tsx`, mounted at the root next to SaveFlow) opens a sheet: "You're following X", Subscribe · $X/month (opens /subscribe) or Not now. Shown only when the creator has a paid recipe and you aren't subscribed, once per creator per app session (in memory, not saved). Tests: `follow-flow.test.tsx`, e2e `people.spec.ts`. Owner to review on the phone.

- 2026-12-19 (Claude): **iOS screenshot runs are out until 2027-01-01**: the EAS free plan's monthly iOS builds are used up (every `[shots]` run since da7ba14 says build-failed for that reason, not a code error). Don't add `[shots]` until then, or the owner upgrades EAS. Native libraries added today (react-native-pager-view 9.0.7, expo-glass-effect, @expo/ui) are the versions Expo Go SDK 58 bundles.

- 2026-12-19 (Claude): the full recipe sheet moved from the player to cook mode (`features/cook/recipe-sheet.tsx`, opened by the scroll icon in cook's top bar; picking a step jumps there). The player's bottom row is just Start cooking; the licence credit sits under the creator row.

- 2026-12-19 (Claude): caching (`src/data/cache.ts`: 60 s stale, 24 h kept, feed/recipe/creator
  queries saved to AsyncStorage for 5 h and restored at launch, cleared on sign-out; lists seed
  `['recipe', id]`; `usePrefetchCreator`). Loading: `Skeleton`/`SkeletonGrid` in `@/ui`, poster
  frames (`Thumb`) under videos until `onFirstFrameRender`.

- 2026-12-19 (Claude): `/recipe/[id]` is now a folder: `_layout` = `RecipePager` (shell; js-top-tabs,
  no bar) with `index` = `RecipeFeed` (vertical `react-native-pager-view` of the feed, only ±1
  pages mounted, `Player active`) and `creator` = `NowPlayingCreator` (follows `useNowPlaying`).
  The stack's back button tint flips per page. Web gets one recipe (`feed-pager.web.tsx`); Jest
  mocks the pager to its first page.

- 2026-12-19 (Claude): Saves shows real poster frames (`media.poster` from the `play` action, `Thumb` in `@/ui`), a true two-column grid (tiles were `w-1/2` plus a gap, so they wrapped to one column), an empty All state, and New collection with a trailing plus.

- 2026-12-19 (Claude): tabs are now a pager (`expo-router/js-top-tabs` + react-native-tab-view /
  pager-view): the gallery is page 0 (route `(tabs)/gallery`, no tab; `+` navigates to
  `/gallery`), then Home, Saves, Profile. Our own floating bar uses real Liquid Glass on iOS 26
  (`GlassView`), blur before. Replaces the native tab bar and the release-only swipe. Native
  iOS menus (`menu.ios.tsx`, SwiftUI Menu with template PNG icons from `scripts/menu-icons.mjs`).
  Spacing guides (design system 14). Dependency budget raised to 43.

- 2026-12-19 (Claude): sideways swipes between tabs (`src/lib/tab-swipe.tsx`, a pan that only
  starts once the finger moves sideways; each tab feature exports a `<Name>Tab` wrapper because
  route files must stay single re-exports). Native tabs can't page interactively, so a swipe
  switches tab on release (no drag-along). Home → right swipe pushes the gallery (already slides
  in from the left); the gallery → left swipe goes back.

- 2026-12-19 (Claude): edit/delete for your own published recipes (⋯ level with the back button,
  only for the creator; `Menu` promoted to `@/ui`; `video` function `delete` action removes the row
  and the Mux asset). Rail moved down beside the title stack; share icon is `Send`. Note: a failed
  publish still deletes the recipe row but leaves its Mux asset (see the 10-asset cap).

- 2026-12-19 (Claude): demo recipes rewritten around six real Commons clips (CC BY / BY-SA,
  credited via the new `recipes.credit` column, shown under the description in the recipe
  sheet). Videos go to Mux through the one-off `demo-media` function (verify_jwt off, only
  touches the six demo recipes without video; stub it once done) driven by the `media`
  workflow (`scripts/media/ingest.py`, `call.py`). Mux free plan caps at 10 assets: the owner approved
  deleting 7 abandoned test uploads, and all six demo videos are now on Mux and linked
  (`scripts/demo-media.json` keeps the ids so `seed-sql.ts` re-seeds with video). `demo-media` is
  now a 410 stub. Open: every picked-but-unpublished video still leaves a Mux asset behind, so the
  10-asset cap will fill again (clean up abandoned uploads, or move to a paid Mux plan). The live
  demo rows were updated in place (chapters upserted by position, nothing deleted) so saves,
  likes and follows survived.

- 2026-12-17 (Claude): every upload failed (phone log: NSURLErrorDomain -1 from the Mux upload).
  The gallery gave the uploader the video's place inside the Photos library, which the
  out-of-process uploader can't read. `videoFile()` now copies it into the app cache first.

- 2026-12-17 (Claude): gallery fix from the owner's phone: thumbnails were blank because
  expo-media-library's iOS ids already start with `ph://` and we added another; lengths were
  milliseconds read as seconds ("1111:35"). Both fixed in `use-video-library.ts`, with a test.

- 2026-12-16 (Claude, unsupervised queue): automatic `check` workflow on every push (results on
  `ci/check-log`); claims board `docs/claims.md`; eas-update skips workflow-only pushes;
  `public.client_logs` + `logEvent()` in `@/data` (frames, upload, gallery, publish); a real
  12-second sample clip so the iOS screenshot run exercises film-strip frames; Stripe sandbox
  verified through the API (subscription, payment, webhook, cancel; test product archived, the
  test customer and one demo follow are left over, harmless); DeepSeek tests for sheet, upload
  status, draft upload; welcome prototype dark mode fixed for the phone viewer. iOS screenshots
  showed the film strip empty with a real clip (reproduced!) and, before iOS 26, the native tab
  bar see-through over Home; tab bar fixed, `js-log.txt` added to the screenshot run to see why
  frames fail. Cause found in expo-video's iOS code: asked before the video loads, it returns an
  empty list (not an error), and `useFrames` took that as done. Now retries; confirmed on the
  simulator (try 2: 4/4 frames). The screens build shows a `frames:` debug line (EXPO_PUBLIC_DEBUG).

- 2026-12-16 (Claude): dashboard fix: `scripts/progress-json.py` now keeps only the status word
  ("done (Stripe-hosted)" becomes done, with the rest in notes; "first pass" shows as in
  progress). Mux publish confirmed working (first real recipe with video), tracker updated.

- 2026-12-14 (Claude): real video gallery on the new-recipe screen (`expo-media-library`): asks
  for access once; with limited access only the picked videos show, with Manage; with none,
  Open Settings or choose one video with the system picker. Library videos upload as the
  original file (no 1080p conversion), so uploads are bigger than through the picker.

- 2026-12-14 (Claude): found why publish failed ("Couldn't publish"): the server's secret-key
  role (service_role) had no rights on the core tables, so every server function that touches
  them was refused (video attach, Stripe webhook, payouts, account deletion). Fixed by the
  `service_role_grants` migration. Publish, checkout and payouts need a retest on the phone.

- 2026-12-14 (Claude): native sheets (part 2): `Sheet` now wraps `@expo/ui` BottomSheet; Jest
  mocks it in `test/setup.ts`; web e2e search check reduced (the web search field is a stand-in).

- 2026-12-14 (Grok): Saves Collections list (profile rows) + All grid forced to two columns
  (`w-1/2`); collection detail matches thumbnail grid; user-facing "folder" → "collection" on
  Saves screens. Waiting on eas-update before calling it live in Expo Go.

- 2026-12-13 (another agent, via the owner): Saves All grid shows thumbnails only, no titles.
  Pushed with one failing test, which Claude updated.

- 2026-12-13 (Claude): profile rebuild, app icon, film strip track, background upload with
  skeleton, describe-chapter layout, native navigation part 1, handoff docs for any agent
  (`AGENTS.md`), `supabase-deploy` workflow, legal drafts copied into `docs/legal/`.

## Business notes (from chats)

- Launch costs about $55 to $70 a month (Supabase Pro $25, Expo Starter $19, Mux near zero
  early, Apple $99 a year, Google $25 once).
- Card fees (2.9% + 30¢) are about 8% of a $6 subscription; creators carry them.
- Video delivery to free viewers is the biggest cost at scale; cap or shape free viewing.
- Go to market: hand-recruit 20 to 50 food creators with a founding no-fee deal; video plus
  cook mode is the wedge; Salt picks is the network effect.
