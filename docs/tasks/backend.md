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

- **First: a new recipe works on a weak connection** (owner, 2026-12-29, 2:40 New York: "at low connectivity uploading was stalling out and not working while keeping us waiting… but signal still worked, the videos were loading. can we investigate… and fix it?"). Yours: `split-for-me.ts`, `steady.ts`, `pace.ts`, `read-frames.ts`, `draft-store.ts`, `src/data`. What people read about it is the frontend's; that task comes once he has said yes to the words.
  **What the log shows** (`client_logs`, 2026-12-28, 02:43 to 02:47 UTC): the first try was refused at once, "Video storage is full" (Mux's free plan), not the connection. In the next two, 7 of 8 `look`s and a `hear` ended after 23 to 27 seconds, most within 50 ms of each other: one connection went, with all that was on it. Usually a look takes 3 seconds and a listen 1. How the video's own upload did isn't written down anywhere.
  **What's wrong in the code** (planner's reading; check it):
  1. **Everything goes at once.** The original video, as big as the camera made it (`Passthrough`), starts up the moment it's picked, beside the 7.5 MB that the steps wait for (59 seconds of video: big pictures 4.5, small ones 2.1, sound 0.9). → Sound first, then pictures, two requests at most, and the video only once those are there. Publishing starts it at once, as now.
  2. **When it's slow we send twice as much.** `orAgain(…, SLOW)` sends the same pictures and sound a second time, beside the first, after 6 seconds. → Only one copy at a time. Go by bytes that move, not by the clock: nothing sent for 10 seconds means cancel, and again on a new connection. (`fetch` doesn't say how far it is; `XMLHttpRequest` and Expo's upload task do.)
  3. **The video starts from zero after a drop, and a stalled one never ends:** one PUT in iOS's background session, with nobody watching it. → Mux's address takes the rest of a file (`Content-Range`): after a stall, ask how far it got and send what's missing. Keep the address and the place with the draft, so that it also goes on after the app was closed. Leaving the app mustn't stop it, which it doesn't today.
  4. **Nothing ever gives up:** the second `split-video` waits "for as long as it takes". → One rule for all of it, counted from the last byte that moved, never from the start, so that slow but moving is left alone. 10 seconds: try again by itself. 45 seconds: stop, keep everything, and say so. The server's thinking, once all is sent, has its own 45. It goes on by itself when the connection comes back or changes, or with Try again, from where it was.
  5. **`isConnected === false` is the only bad connection we know.** → One small store for the frontend: `fine`, `slow` (moving, more than 15 seconds to go), `stalled`, `stopped`, `offline` or `full`, and how much is sent of how much. For the steps, and for the video of a post that's on its way.
  6. **Lighter on a weak connection,** and only there: what goes on a good one stays exactly as it is, or the steps' score changes. A small picture is 34 KB for 200 pixels wide, which seems a lot; base64 adds a third; the big ones could be fewer and smaller.
  7. **Full isn't failed:** 507 has its own state (`full`), without a Try again that can't work.
  8. **The log keeps what it couldn't send,** with the time it happened, and sends it later: now the notes about a bad connection are the ones that get lost. Add to it: the video's size, how long it took, stalls, how often it started again.
  **Prove it** with a connection made slow on purpose (web export with Chrome's throttling, or a small proxy), before and after, the same 60 second video: 100 KB a second up, 30 KB a second, 200 with a cut every 20 seconds, and gone halfway. Numbers in `docs/handoff.md`. Good means: at 100 KB the steps come in under 90 seconds, nothing is sent twice, a cut never starts the video over, and dead is said within 45 seconds with nothing lost.

Nothing right now.

## Now: creators' web pages that work

The owner, 2026-12-27, 20:47: "Make creator web pages functional." He has a picture; the same in `prototypes/link/`: `subscribe.html`, `subscribe-video.html`, `youre-in.html` (open them beside today's page; frontend looks them over when they're up). This is the "planner's yes" for subscribing on the web. In this order, each shipped by itself.

~~**1. The pages open, without the owner's test recipes**~~ and ~~**2. A look at your own page**~~: on the server since 2026-12-28 (`pages_open`). One of the owner's own videos goes on the web with `insert into private.on_web values ('recipe id');`.

~~**3. Subscribe**~~, ~~**4. Cancel online**~~ and ~~**5. A free recipe**~~: on the server since 2026-12-28; every trap in the table is a test (`payments.test.ts`, "paid on a creator's web page") and most are in the rehearsal. **For the planner:**
- The words are mine where there was no picture: "You already subscribe", "You had the free trial", "That's your own page", "That didn't work out", the two emails (`_shared/join-words.ts`), `/subscriptions` and the link's page (`_shared/page.ts`). The yes to renewing at checkout and the yearly email now also name cookwithsalt.com/subscriptions.
- An owner without payouts can try Subscribe in the look at his own page on the test copy: Salt keeps the test money. With his own address it says it's his own page, so another one.
- Somebody can take back a cancel on Stripe's page while the creator is leaving Salt; the nightly check stops the renewal again.
- A look at your own page is gone after its hour, tried on the live site: the Worker keeps nothing of it.

All of it goes into the rehearsal (`payments.md`) and into "Proven first" in `docs/going-live.md`. Money first: if something here is unclear, nobody is charged.

## First, before everything below: payments that can't go wrong

The owner, 2026-12-26: "i want payments to be bulletproof", "don't stop until you've done everything to make it very seamless to transition", "save all our configurations in a manner that makes it very easy to re-apply them to prod".
Read `docs/going-live.md` (what must be true, what's broken) and `docs/settings.md` (every setting, two copies) first. All of it by January 15, in this order: the top costs the most money. **Each one starts with a test that fails today.** The planner tried the broken ones in the sandbox with the deployed code; those are facts, not guesses.

~~0. Only by the month~~ Done 2026-12-26.

~~1. One subscription for one fan and one creator~~ and ~~2. Nobody gets in for free~~ Done 2026-12-26 (`docs/handoff.md`). The switch: `update private.payments set state = 'paused', why = '…';` (`open`, `paused`, `closed`).

~~3. Refunds and disputes~~ Done 2026-12-26 (`docs/handoff.md`). **Planner:** a refund is `select private.refund('pi_…', 'why');` or a part of it, in cents, `select private.refund('pi_…', 'why', 300);`. A few seconds later `select * from private.refunds order by id desc;` says who got what. After a dispute the two are in `private.barred`; take the row out to let them again.
**Planner, the Terms:** what a creator owes can be taken from their bank only once the Terms say so ("If a refund or chargeback is more than what you have with Stripe, Stripe can take the rest from your bank account."). Tell me when it's in; it's one line (`debit_negative_balances`).

~~4. Somebody hears about it~~ Done 2026-12-26 (`docs/handoff.md`). **Planner:** `select private.check_payments();` runs the check now; a minute later `select * from private.checks order by id desc limit 1;`. Alerts are in `private.alerts`; the real copy also emails each to hello@cookwithsalt.com, the test copy doesn't.

~~5. Leaving~~ Done 2026-12-26 (`docs/handoff.md`). **Planner:** what people paid for days nobody could watch: `select private.refund_days('creator id', 'from', 'until or null', 'why');`, one refund for each payment, by the day. To open everybody's page on the web, take `false and` out of `private.page_open`. The Terms could say it too: a creator who leaves keeps getting paid until their subscribers' months end.

~~Holes found when the owner asked how sure we are~~ (2026-12-27): changing your mind after cancelling, a bank that wants a yes to a renewal, a card declined when the free trial ends, a new price while people pay the old one. Built and in the rehearsal. 

~~6. The proof~~, ~~7. Every setting in the repo~~ and ~~8. Small~~ Done 2026-12-26 (`docs/handoff.md`). **Planner:**
- The table with every case: `ci/payments-log`, `payments.md`, after every push that touches payments. It pays with test cards through Stripe's API with the same terms `subscribe` gives the checkout: it opens the checkout page and reads it, and stops before the card, because Stripe guards that page against robots. **So nobody has typed a card in there yet**: that's for a person, once in the sandbox (test card 4242 4242 4242 4242) and at the dress rehearsal.
- Left for you or the owner: what `private.not_ready()` lists for Stripe's dashboard (the test copy says the same as the real one will); `RESEND_SMTP_KEY` in GitHub for the real copy.
- ~~At launch, 30 sign-in emails an hour is few~~ 300 an hour on the real copy (`supabase-deploy`), 30 on the test copy. The checks were tried again by hand (two at once, refund, dispute): all right.
- ~~`debit_negative_balances`~~ on since 2026-12-27.
- ~~A card declined at the end of a free trial~~ closes the paid recipes at once since 2026-12-27.

## cookwithsalt.com: online since 2026-12-26

Built 2026-12-26 (`docs/handoff.md`): the front page, a creator's link and their page. The Worker is in Cloudflare, so what you push is what people see. Frontend has the front page now, for the look and the motion. **Until the owner says so, nobody has a page** (`private.page_open`), and search engines stay away until launch.
Terms and Privacy go in when the planner says the texts are ready.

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
