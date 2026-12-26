# Backend builder: tasks

Everything without a look: the server, the data layer, and what turns a video into steps and ingredients.
Do them in order, one at a time; finish what you're in the middle of first. How two builders share one
branch is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`. Take a task out
when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/backend` on the owner's board first (`CLAUDE.md`).

**Quality decides.** Speed and cost only break ties (owner, 2026-12-23).

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

**From the planner's bug scan, 2026-12-26 (owner: "scan for bugs and fix them"). First of all, in this order. Each one with a test that fails without the fix.**

- **Every save waits 6 to 8 seconds for its message** (`src/data/hooks.ts`). Two causes, both to fix:
  1. `useRecipe('')` asks the server for a recipe without an id. The Continue bar and the signed-out page do that whenever they have nothing to show: 112 answers of 400 in the last day, each tried four times. `enabled: Boolean(id)`.
  2. `useWrite` returns `invalidateQueries()`, so `onSuccess` of every write (a comment, saving a posted recipe, closing a report) waits until everything on the phone is loaded again, on a slow connection for long. Start the refresh, don't wait for it.
  Seen in the web export: `/reports`, "Keep it", and "Kept. Report closed" with Undo comes after 6.4 seconds. With only the first fix: 0.8.
- **What isn't there any more is asked for four times.** A recipe or creator that's gone (not found, or an id that isn't one) shouldn't be tried again; a lost connection should. Then frontend's page below comes at once, not after 7 seconds.
- **A new recipe on a weak connection** (`split-for-me.ts`). The owner tried four times at noon today (`client_logs`, 17:10 to 17:25 UTC); three failed.
  - `SILENT` (12 seconds) also counts the time the pictures take to get there, over 1 MB. On a slow connection it gives up while they're still on their way and starts over from zero, which makes it worse. Wait 12 seconds between lines, but for the first one as long as this phone needs to send that much (it has just sent the big pictures: you know how fast that went), 45 seconds at most.
  - No connection at all: don't fail. It says so, keeps the video and starts by itself when the phone is online again. Tell frontend what it can read; the words are the planner's: "You're offline. Salt starts when you're back."
  - At 17:13:06 the app went away right after "pictures read", and came back at 17:15:34. A crash, or the owner closing it: the trail can't say. Make it tell: note when the app goes to the background or is closed, how much memory it uses if the phone says so, and whether it was online. If the same trail comes twice, look at reading the pictures (big pictures, small ones and the sound at once, beside an upload).
- **Small ones on the server:** the rule on `client_logs` uses `(select auth.uid())`; `cron.job_run_details` keeps 7 days and `client_logs` 60; "jumped" is logged only when it took over 700 ms (505 lines in three days, from one person).

Nothing right now.

## cookwithsalt.com: online since 2026-12-26

Built 2026-12-26 (`docs/handoff.md`): the front page, a creator's link and their page. The Worker is in Cloudflare, so what you push is what people see. Frontend has the front page now, for the look and the motion. **Until the owner says so, nobody has a page** (`private.page_open`), and search engines stay away until launch.
Terms and Privacy go in when the planner says the texts are ready.

## Then, once every phone has the app of 2026-12-26: the last of the four locks

`fee_percent`, `fee_until`, `suspended_at`, `payouts_ready` and `email_on_publish` close in `profiles` (`revoke select`, then a grant of the other columns). The app asks `my_terms()` for them since 2026-12-26; one from before would show no recipes at all, so not on the same day.

## Next: everything ready for Apple, so the owner does next to nothing

The owner, 2026-12-26: "anything you can do rn to make the manual steps ahead of me before launch as few as possible? esp for apple developer stuff?" He joins Apple as himself in January and makes one key. **From then on no step may need him, a Mac or an Apple sign-in.** Build it all now, asleep until the key is there.

1. ~~The app's id~~ and 2. ~~`app.json` for a real app~~: done 2026-12-26, `docs/handoff.md`. When there's an Apple team, its id goes into Supabase as `APPLE_TEAM_ID` (not a secret, no need for the owner: the workflow can read it from Apple with the key), and links to creators open the app.
3. **The `testflight` workflow** is there (`.github/workflows/testflight.yml`; `[testflight]` in a commit, `[testflight-dry]` to only build). Xcode signs with the key itself, so no certificates are kept anywhere, not at EAS either. Trial builds: see `ci/testflight-log`.
   - **Planner, two things Apple gives no key for, so the owner needs them on his list:** making the app in App Store Connect once (Apps, +, New App: name, language, `com.cookwithsalt.app`; the first run of the workflow registers that id), and a key for notifications (Keys, Apple Push Notifications), which Expo needs to send them. The App Store Connect key's role is Admin: a smaller one can't sign.
4. ~~A way in for Apple's reviewer~~ Built 2026-12-26 and shut (`functions/review`). Planner: to open it, `REVIEW_EMAIL`, `REVIEW_CODE` (6 digits) and `REVIEW_UNTIL` (a date, at most 60 days ahead) go into Supabase, by the owner. Sign in once with that address first, so that the account is there, and give it a subscription.
5. **The store page as a file:** `store.config.json` from `docs/store/listing.md` **after the owner has approved the words** (not yet), sent by the same workflow. The table of what salt collects is checked and corrected (2026-12-26).
6. ~~The pages Apple asks for~~ Built 2026-12-26: `/privacy`, `/terms` and `/help` are the documents in `docs/legal/` and `docs/store/help.md`, put online by the deploy. Planner: to open one, add its name to `OPEN` in `supabase/functions/_shared/text-page.ts`. It stays closed while a [BRACKET] or "draft" in its title is left; take out the "working draft" lines and "@David Chen" too.
7. ~~One command that says what's missing~~ `node scripts/ready.mjs`; it ends with one query for the database (`private.not_ready()`).

What he still has to do himself comes to the planner, in words for a phone, never as a surprise on the day.

## Then: three things the owner decided (2026-12-26)

**1. Creators are paid once a month, on the 1st.** Built 2026-12-26: `payouts` sets it for every account it sees, the ones from before when they next open Earnings. Left: see it once on a test account (`client_logs`, area `payout-schedule`, has what went wrong).

**2. The AI moves to a company in the US: Together AI.** Built 2026-12-26 and not used yet (`together` in `_shared/ai.ts`): only their US address, thinking off with `reasoning.enabled`, no falling back to DeepSeek. **It waits for `TOGETHER_API_KEY` in Supabase** (the owner, on the board).

- Their page for 1017 says it runs at the US address; the one for 1214 says nothing about that, so it's 1017. `TOGETHER_MODEL` in Supabase tries another: ask the US address for 1214 once the key is there.
- Their pages say nothing is kept, by default. Whoever makes the key looks at "zero data retention" in the account's settings.
- Then the scorecard (`docs/split-video-results.md`) once, against today's: as good, and as fast to the first step. Only then `AI_PROVIDER` = `together`, and DeepSeek comes out. If it's worse, stop and tell the planner.
- When it's switched: the lines on DeepSeek in `docs/legal/privacy.md` ("Together AI, in the United States"); tell the planner, who changes the Claude Doc too.

**3. Nobody's video goes to an AI company before they said yes.** Built 2026-12-26 and off: frontend turns it on with the question (`ASK_FIRST` in `_shared/limits.ts`).

## Then: subscribing on the web (waits for the planner's yes)

What Apple's purchase would take is written down: `docs/stripe-plan.md`, "Apple's purchase, or only the web". It ends in one suggestion: build *Subscribe* on a creator's web page before February, needed or not. The planner says when.

## Then: what's left of the creator tools

The owner's list (doc "Creator gaps", 2026-12-20); frontend's file has what each one looks like. All of its "now" is built. Your half, in this order (sharing a clip is dropped: the owner, 2026-12-24; look again once salt has a website to link to):

1. **Patreon, waits for the owner** (a Patreon developer account): "Already a member on Patreon? Connect Patreon" gives a creator's paying Patreon members their recipes here, as the Substack list does now (`linked_memberships` has room for
   it). Prepare nothing yet.
2. Only when creators ask: recommendations between creators, gifts, and web pages that search engines find.

## 4. Learn from the owner's edits

- What they change is in `private.edits` (SQL, server only): `what` holds `first` (Salt's version; null for drafts from before), `now`, `did`
  (merges, splits, moves, undos), `heard`, `looked`, `raw`, `duration`. Drafts are sent when closed, and once the app opens.
- One thing to look at already: 8 steps in 32 seconds, and the owner merged two. Taking out the limits on short videos may have
  tipped it towards too many steps. But the owner also published a 59-second silent video with all 12 of Salt's steps kept, so
  many short steps aren't wrong in themselves.
- **The owner's version is right about what the steps are, not about the exact moment** (owner, 2026-12-23: "I'm approximating as
  best as I can", Salt can see the frame a cut starts on). Learn from which steps they join, split, add, drop or reword, from
  ingredients and amounts, and from a start moved to a different shot or sentence. Before comparing starts, move theirs to the
  nearest cut or sentence start; if that's where Salt had it, it isn't a mistake. Never fit to differences under about a second.
- After a handful, show them what Salt got wrong most, in a few lines, and suggest rules for it.
- **Nothing from these videos goes in the repo:** it's public, and they're other people's Reels. No pictures, transcripts, words
  or answers. They go when the recipe is deleted.
- Report talking and silent videos separately. Don't fit the rules to a few videos.

## 5. Faster, where quality holds

- Reading the pictures is quick now (1 second for a minute of video, 4 for two, on the owner's phone, with the video playing). A
  recipe takes 8 to 12 seconds; what's left is looking (3 to 5) and writing the first step (2 to 4). Lost connections, which made two
  of the last twenty take 31 and 46 seconds, are asked again after 6 to 12 since 2026-12-24: check `client_logs` (area `split`, "trying again").
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
