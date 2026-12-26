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

## First, before everything below: payments that can't go wrong

The owner, 2026-12-26: "i want payments to be bulletproof", "don't stop until you've done everything to make it very seamless to transition", "save all our configurations in a manner that makes it very easy to re-apply them to prod".
Read `docs/going-live.md` (what must be true, what's broken) and `docs/settings.md` (every setting, two copies) first. All of it by January 15, in this order: the top costs the most money. **Each one starts with a test that fails today.** The planner tried the broken ones in the sandbox with the deployed code; those are facts, not guesses.

**0. Before all of these: only by the month (owner, 2026-12-26: "yes we can do monthly only").** A year pays the creator at once, and if they leave, salt owes the rest. Take the year out, don't hide it: `subscribe` knows only the month (an older app that asks for a year gets a no, never something else than it asked for), `pricesFor` makes one price, `renewals` keeps only the reminder once a year that California wants from monthly ones, and sample subscriptions by the year become monthly (the owner's Earnings number on the board changes: correct it there). The `plan` column stays. Substack's lists may still say "yearly": that's about their subscribers there.

**1. One subscription for one fan and one creator.** Two checkouts open at once both get paid. `subscriptions` holds one row for the pair, so the second takes the first one's place; when either ends, its row goes, and the other keeps charging a fan who has no access and can't see or cancel it.
- `subscribe` asks Stripe, not only our table: does this customer already have a live subscription for this creator? Then "subscribed", and the row is put right. Their other open checkouts for this creator are expired before a new one is made.
- `syncSubscription`, when a second one turns up anyway: keep the older, end the newer at once and refund it whole (with the creator's part, task 3). When one ends, look for another live one before the row goes.
- Two messages about the same subscription at the same moment: the older answer must never be written last.
- A row with `sample` that stands in the way of a real payment gives way.

**2. Nobody gets in for free, and no money goes to the wrong place.** Without `STRIPE_SECRET_KEY`, `subscribe` makes a free subscription for everybody. `PAYMENTS=stripe` in `docs/stripe-plan.md` is read by no code.
- The copy says what it is (`SALT_COPY`: `test` or `real`). Real accepts only live keys and test only sandbox keys; missing or mixed up: 503 and an alert (task 4). A message whose `livemode` doesn't fit is refused.
- One row with `open`, `paused`, `closed` (`docs/going-live.md`, "The switch that stops it"), read by `subscribe`; the app can ask for it. Every copy starts `closed`, except today's.
- On the real copy: no pretend subscription, no demo creator (`!creator.demo` lets them take money into Salt today), and only a creator whose `payouts_ready` Stripe confirms at that moment.
- `account` with no key skips Stripe quietly and deletes the person, and their card keeps being charged. It has to refuse.

**3. Refunds and disputes.** Seen: a plain refund takes $7 from Salt and the creator keeps $5.75. A dispute takes $7 and a $15 fee from Salt, the creator keeps theirs, the fan stays in and is charged again next month. With `reverse_transfer` and `refund_application_fee` it comes out right (tried).
- One function for every refund, whole or in part, always with both. The planner can call it from the database for one payment, with a reason; it answers with who got what. A second call changes nothing.
- `charge.dispute.funds_withdrawn`: the creator's part comes back (a transfer reversal), the subscription ends at once, no new one for this fan and this creator. `funds_reinstated`: the creator gets it again. **Salt pays the $15.** (Planner's guess: a creator can't prevent a stolen card.)
- `charge.refunded`, also one made in Stripe's dashboard: if the creator's part didn't come back, get it.
- The creator's balance may be too small: `debit_negative_balances` on, for new accounts and old ones. The Terms get a line first (planner). If a reversal fails, try again every night and tell the owner.
- Earnings shows money that went back as its own line.

**4. Somebody hears about it.** Nothing tells anybody when payments break.
- A table of alerts and an email to hello@cookwithsalt.com, one for each thing, not one for each try: a message that couldn't be applied, a dispute, a failed payout, a creator Stripe has stopped, a refund whose reversal failed, a key that doesn't fit, a balance under $0, no message from Stripe for two days though there are subscribers.
- **A check every night** that compares Stripe with our table, both ways: paying but not in, in but not paying, two for one pair, a wrong price, fee, end date or creator's account. It puts right what is certain, and reports all of it. The planner can run it any time. Stripe's list is the truth.
- Declined for more than 21 days: ended by us, whatever Stripe's dashboard says.

**5. Leaving.** Today everything ends the same second and nobody gets anything back; the agreement with the first creators promises "subscribers keep what they paid for until their period ends".
- A creator who deletes their account: no new subscribers, no renewals, and their page closes to everybody else at once. Those who pay keep the recipes until their month ends; then it's all deleted, 31 days at most. No refunds needed. The creator sees the day before they say yes (frontend has the words). Apple allows a deletion that takes time if people are told how long.
- A fan who deletes theirs: all subscriptions of that customer **in Stripe**, not only the ones in our table. If Stripe doesn't answer, nothing is deleted.
- Suspended by us: as it is, and what they were paid for days nobody could watch is refunded, at the planner's word.

**6. The proof.** Every row of "Proven first" in `docs/going-live.md` as a test with Stripe's test clocks: subscribe, renew, decline, recover, cancel, refund, dispute, two at once, leaving, founding months ending, messages late, twice and in the wrong order. Through our own functions, not only straight at Stripe.
- No key for the owner to add: `payout-rehearsal` had GitHub's own signed token open a function that uses the server's key. The same way here, only on the test copy, only with a sandbox key.
- By hand from Actions, and by itself when a push touches the payment files. Whatever it makes, it deletes. The table with pass or fail goes to a `ci/` branch, and the planner copies it into `docs/going-live.md`.
- The planner's leftovers of 2026-12-26 go with the first run: test clock `clock_1Ur3L2Rpdo8KFZms6NiMX1ts` (its three customers go with it) and customer `cus_VsMIx0KW0gvZ4k`. Their subscriptions are cancelled, and our tables are clean.

**7. Every setting in the repo, and a second copy.** `docs/settings.md` is the list; make it true.
- `supabase config pull` in the workflow, once: sign-in, its emails and their sender are typed in by hand and nobody but the owner can see them. Into `config.toml`, no secrets (check before it's pushed: the repo is public). After that `config push` in the deploy, and `config diff` in its log: a difference fails the run.
- **The address `ljgnbqcrkiwjvvelshoc` is written into 8 places in the migrations** (the daily jobs and the push), the app, `web/worker.js`, the deploy and `.mcp.json`. On a second copy the nightly jobs would call the first one. One place in the database says which copy this is; the rest from the build's settings. Fix it with a new migration, never in an old one.
- What Stripe's API can set: one file, and one function that puts it on whatever account its key belongs to, makes the webhook, keeps that webhook's secret itself (Vault) and changes nothing the second time. It ends with a list of what's still missing, also of what only the dashboard has (`docs/settings.md`): Terms address, statement name, charges and payouts allowed.
- The deploy: `feature/**` to the test copy, `main` to the real one. Asleep until the real one exists; its keys in a GitHub environment that only `main` can use. The store build talks to the real copy, Expo Go to the test copy.
- **Try it from nothing in CI:** an empty Supabase in Docker, all migrations, config and functions, then `private.not_ready()`. That shows today whether something is only on the server.
- `scripts/ready.mjs` gets the payment rows; every copy can be asked the same questions.
- Don't make the second project yet: the planner does it with the owner in January.

**8. Small, but before January 15.**
- Checkout: `payment_method_types` card and link (a session made as ours offers Klarna, Cash App and Amazon Pay today), `adaptive_pricing` off (it's on by itself, and shows other currencies), open for 30 minutes, our colors and logo (`branding_settings`), 10 a day for each person. The product's `statement_descriptor`: `SALT MARIA`, by the rules in `docs/settings.md`, so nobody disputes a payment they don't recognize.
- A door to change the card: Stripe's portal, only for that and invoices (cancelling stays ours). Frontend needs the subscription's `status`, and the address.
- `fee-reset` stops at the first subscription that fails and leaves every other one unchanged. Do the rest, report the one.
- A new bank account: an email to the creator at once ("Your payouts now go to another bank account. Not you? Write to us."), and a new sign-in code before the bank can be changed.
- `npm:stripe@23` and the others take whatever is newest at each deploy: one exact version each, and a lock file.
- `payout-rehearsal` is still on the server and not in the repo: delete it, and let the deploy remove what the repo doesn't have.
- `stripe_events` grows forever: keep 90 days.


## cookwithsalt.com: online since 2026-12-26

Built 2026-12-26 (`docs/handoff.md`): the front page, a creator's link and their page. The Worker is in Cloudflare, so what you push is what people see. Frontend has the front page now, for the look and the motion. **Until the owner says so, nobody has a page** (`private.page_open`), and search engines stay away until launch.
Terms and Privacy go in when the planner says the texts are ready.

## Then, once every phone has the app of 2026-12-26: the last of the four locks

`fee_percent`, `fee_until`, `suspended_at`, `payouts_ready` and `email_on_publish` close in `profiles` (`revoke select`, then a grant of the other columns). The app asks `my_terms()` for them since 2026-12-26; one from before would show no recipes at all, so not on the same day.

## Next: everything ready for Apple, so the owner does next to nothing

The owner, 2026-12-26: "anything you can do rn to make the manual steps ahead of me before launch as few as possible? esp for apple developer stuff?" He joins Apple as himself in January and makes one key. **From then on no step may need him, a Mac or an Apple sign-in.** Build it all now, asleep until the key is there.

1. ~~The app's id~~ and 2. ~~`app.json` for a real app~~: done 2026-12-26, `docs/handoff.md`. When there's an Apple team, its id goes into Supabase as `APPLE_TEAM_ID` (not a secret, no need for the owner: the workflow can read it from Apple with the key), and links to creators open the app.
3. **The `testflight` workflow** is there (`.github/workflows/testflight.yml`; `[testflight]` in a commit, `[testflight-dry]` to only build). Xcode signs with the key itself, so no certificates are kept anywhere, not at EAS either. The trial build works since 2026-12-26 (`macos-26`, 24 minutes): only Apple's key is missing.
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
