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

Nothing right now.

## cookwithsalt.com: online since 2026-12-26

Built 2026-12-26 (`docs/handoff.md`): the front page, a creator's link and their page. The Worker is in Cloudflare, so what you push is what people see. Frontend has the front page now, for the look and the motion. **Until the owner says so, nobody has a page** (`private.page_open`), and search engines stay away until launch.
Terms and Privacy go in when the planner says the texts are ready.

## Next: four small locks (planner's check of the server, 2026-12-26)

Nothing leaked and nothing is wrong today; these are doors nobody uses. The rest of the check was fine: every table has rules, owner-only functions check for the owner, paid steps need access.

1. **The old `videos` bucket** is public, empty, and any signed-in person may put 500 MB files in it. Videos go to Mux now, so the bucket, its rules and `recipes.video_path` go.
2. **`truncate`, `trigger` and `references`** are granted to `anon` and `authenticated` on every public table. Row rules don't cover `truncate`. Nothing exposes it now; take all three away, and from tables made later too (default privileges).
3. **What everybody can read in `profiles`:** `fee_percent`, `fee_until`, `suspended_at`, `payouts_ready` and `email_on_publish` are between that creator and salt. Only they should get them. The app reads the first two for your own Earnings.
4. **`comments`:** a person can send `created_at` and `taken_down_at` with a new comment. The server sets those.

## Next: everything ready for Apple, so the owner does next to nothing

The owner, 2026-12-26: "anything you can do rn to make the manual steps ahead of me before launch as few as possible? esp for apple developer stuff?" He joins Apple as himself in January and makes one key. **From then on no step may need him, a Mac or an Apple sign-in.** Build it all now, asleep until the key is there.

1. **The app's id for good: `com.cookwithsalt.app`** (planner's guess; it's `com.davchen.salt` now, and can't be changed after the first release). Everywhere it's used, the simulator run too (`.maestro`, tell frontend).
2. **`app.json` for a real app:** only standard encryption (`ITSAppUsesNonExemptEncryption` false), build numbers that count up by themselves, every permission text read again, Apple's privacy manifest, links to cookwithsalt.com opening the app (the site's half too), a real notification setup instead of Expo Go's. An update sent over the air must never reach an app
   that lacks its native part (`runtimeVersion`).
3. **A `testflight` workflow, started by hand or by a word in a commit:** builds, signs and sends to TestFlight with one App Store Connect key. Certificates and profiles are made and kept by EAS. Where it builds is yours: Expo's free iPhone builds are used up until January 1, GitHub's Macs are free for this repo.
   - Three GitHub secrets, entered by the owner on his phone: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the file's text; survive lost line breaks). Without them it says so and stops.
   - **The repo is public, so its logs and artifacts are too:** no key, certificate, profile or `.ipa` in either.
   - A dry run now that goes as far as it can without Apple, so that January has no surprises.
4. **A way in for Apple's reviewer.** They can't read our email, so a code by email means a rejection. One account, one fixed code that works only for that account, off unless we're in review, nothing about it in the repo. Ask the planner if it can't be made safe.
5. **The store page as a file:** `store.config.json` from `docs/store/listing.md` **after the owner has approved the words** (not yet), sent by the same workflow. Check the table of what salt collects against the code now, and correct it.
6. **The pages Apple asks for,** built and closed until the planner opens them: `/privacy` and `/terms` from `docs/legal/*.md` (they say "This page isn't here" while a [BRACKET] is left), and `/help` with hello@cookwithsalt.com.
7. **One command that says what's missing** before we send it in: demo and test recipes gone, brackets gone, Stripe live, pages open, reviewer in. The planner runs it, not the owner.

What he still has to do himself comes to the planner, in words for a phone, never as a surprise on the day.

## Then: what Apple's in-app purchase would take (look only, build nothing)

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
