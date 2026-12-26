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

- **It's "Salt", with a capital S, everywhere but the logo** (owner, 2026-12-26): every email (subject, text, sender's name), notifications, what the functions answer to people ("turn emails off in Salt: Profile, Emails"), and what people read in Stripe's checkout, receipts and card statements. The food stays lowercase, and so do addresses and names in the code. Terms, Privacy and Help are done by the planner in `docs/`. Frontend does the app and the website.
- **The logo always has its period, the salt cube** (owner, 2026-12-26). If an email shows the logo as typed "salt", it becomes the drawing (`_shared/wordmark.ts`, as a picture with "Salt" as its text, because mail apps don't draw SVG), or no logo at all.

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
5. **The store page as a file:** `store.config.json` from `docs/store/listing.md` **after the owner has approved the words** (not yet), sent by the same workflow. Check the table of what salt collects against the code now, and correct it.
6. ~~The pages Apple asks for~~ Built 2026-12-26: `/privacy`, `/terms` and `/help` are the documents in `docs/legal/` and `docs/store/help.md`, put online by the deploy. Planner: to open one, add its name to `OPEN` in `supabase/functions/_shared/text-page.ts`. It stays closed while a [BRACKET] or "draft" in its title is left; take out the "working draft" lines and "@David Chen" too.
7. ~~One command that says what's missing~~ `node scripts/ready.mjs`; it ends with one query for the database (`private.not_ready()`).

What he still has to do himself comes to the planner, in words for a phone, never as a surprise on the day.

## Then: three things the owner decided (2026-12-26)

**1. Creators are paid once a month, on the 1st.** Built 2026-12-26: `payouts` sets it for every account it sees, the ones from before when they next open Earnings. Left: see it once on a test account (`client_logs`, area `payout-schedule`, has what went wrong).

**2. The AI moves to a company in the US: Together AI.** The same model, so the prompts stay. In `_shared/ai.ts` a third provider:

- Only the US address, `us-api.together.ai` (their "US-only processing", about 25% on top). The normal one may run elsewhere. If it fails, don't fall back to DeepSeek: retry, then say so, as now.
- The newest DeepSeek V4.1 Flash that takes pictures and is really on there (1214 said "launching soon" on December 25; else 1017). Thinking is switched differently: look it up. Nothing stored on their side: check that the account's setting says so.
- The key is `TOGETHER_API_KEY`, which the owner adds in Supabase. Build it before the key is there; put "add the key" on the board only when it's ready to try.
- Then the scorecard (`docs/split-video-results.md`) once, against today's: as good, and as fast to the first step. Only then switch `AI_PROVIDER`, and take DeepSeek out. If it's worse, stop and tell the planner.
- When it's switched: `docs/legal/privacy.md` lines on DeepSeek change ("Together AI, in the United States"); tell the planner, who changes the Claude Doc too.

**3. Nobody's video goes to an AI company before they said yes.** Apple requires it (guideline 5.1.2(i)) and rejects apps without it. Frontend builds the question ("Ask before a video is read" in `frontend.md`). Yours: when they said yes, saved on their account (only they can read it), and the functions that send pictures, speech or pasted text to the AI refuse without it, with an answer the app can act on. Older app versions must get words, not a dead end.

## Then: what Apple's in-app purchase would take (look only, build nothing)

The owner chose on December 26: **our own checkout first, sent to Apple in early February; if they say no, fans subscribe on cookwithsalt.com and only sign in in the app.** So the third point below matters most: how much is missing for that, so it's a week and not a month if we need it.

Apple may want its own purchase beside our checkout (`docs/stripe-plan.md`, "The stores"). Before the owner chooses, find out and write down in `docs/stripe-plan.md`, one page:

- What it takes for a subscription per creator, each with their own price: Apple's Advanced Commerce API and who may use it, what Substack and Patreon do, what changes in `subscribe`, renewals, refunds, payouts (Apple pays monthly), and days of work.
- What a fan would pay so that the creator gets the same: at $7 on the web, with Apple's small business rate of 15%, and with 30%.
- What salt looks like as a "reader" app: nothing for sale in the app, or only a button to cookwithsalt.com/maria, where a fan subscribes and then signs in. What's missing on the web page for that (checkout there is worth having anyway: a fan could pay before they have the app).
- What we'd write in the review notes for each.
- Also on Stripe's side: salt pays $2 a month for each creator who gets paid, and 0.25% + 25 cents a payout, because `fees_collector` is `application`. Is there a setup where Stripe charges neither ("Stripe handles pricing"), and what would it change for a fan who subscribes to several creators?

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
