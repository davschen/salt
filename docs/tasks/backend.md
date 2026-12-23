# Backend builder: tasks

Everything without a look: the server, the data layer, and what turns a video into steps and ingredients.
Do them in order, one at a time; finish what you're in the middle of first. How two builders share one
branch is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`. Take a task out
when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/backend` on the owner's board first (`CLAUDE.md`).

**Quality decides.** Speed and cost only break ties (owner, 2026-12-23).

**The frontend is waiting (2026-12-23), on two things the owner approved.** After the demo videos you're in the middle of,
please do these before Task 4. First only the types and the sample version in `src/data`, pushed on their own, so the
screens can start; the server can follow. Names are a suggestion.

1. **What was taken down, listed in Reports.** `useTakenDown()`, owner only, newest first: what `useReports()` gives, plus
   `settledAt`. And a `restore` action for `useSettleReport()`: visible again (a person: can post, payments carry on), with
   its old reports staying closed. `undo` keeps reopening them, for the few seconds after a decision.
2. **Notifications,** as in the approved mock (https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4, `prototypes/notifications/`).
   - `News`: `id`, `kind` (`recipe`, `reply`, `subscriber`, `payout`), `at`, `isNew`, `person` (`id`, `name`, `photo`), `others`
     (3 new subscribers on a day are one item: Ana and 2 others), `recipe` (`id`, `title`, `poster`), `commentId` and `text` (a
     reply), `amount` in dollars (a payout).
   - `useNews()`, a page at a time like the other lists; `useHasNews()` for the dot on the bell; `markNewsSeen()`.
   - On `useMe`: `newsOff: kind[]` with `setNews(kind, on)`, and `quiet: creatorId[]` with `setQuiet(creatorId, on)` (one
     person turned off). Everything is on until turned off. A kind turned off isn't listed or sent.
   - **New recipes go to everyone who follows or subscribes,** not only those who pay. Send when the video can be
     watched, once per recipe, never for an edit. Not to anyone blocked, nor for a suspended person or a taken-down recipe.
   - **Replies:** comments can't be replied to yet. `Comment.replyTo` (the comment's id) and `addComment({ ..., replyTo })`.
     One level: a reply to a reply belongs to the same comment. Tell the person replied to, not yourself.
   - `savePushToken(token)`: the phone's Expo push token, one per device, forgotten at sign-out. Sending goes through
     Expo's push service. Each carries where it opens: `{ kind, recipeId, commentId }`.
   - A payout is sent when Stripe says it has left, with the real amount.

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **Setting up payouts is broken: do this first** (owner, 2026-12-23: "the button does nothing"). `payouts` answered 500 at 19:50
  UTC. Stripe refuses `stripe.accounts.create` for new Connect integrations and wants Accounts v2 (`POST /v2/core/accounts`):
  country US, Express dashboard, the platform collects fees and carries losses, a recipient that can receive transfers. Its
  error in the function log shows the whole request. Check it against Stripe's own docs; `npm:stripe@18` may be too old for it.
  - Everything after it has to work with such an account too: the onboarding link, `ready` in `payouts`, checkout's transfer to the
    creator with our 10%, and what `safety` and the webhook do.
  - No account was ever made for a real person (`billing.stripe_account_id` is empty), so there's nothing to move over.
  - Try it in the sandbox to the end: onboarding with Stripe's test details, then a test subscription that pays the creator. Until
    then no paid recipe can be posted. Log a failure in `client_logs` with Stripe's reason.
- **(From the frontend) `Media.hue`** isn't used by any screen any more; drop it when convenient.

## 3. No new demo videos after all

The owner, 2026-12-23: they don't need them, and deleted the two that were posted on their account. They test with screen
recordings of Instagram Reels instead.

- **Post no more of them.** The `split-test` run "Old demos away, the rest of the new ones up" (51420289873) was still going at
  19:50 UTC, stuck on installing ffmpeg, and would post the other six. Stop it, and take down any it posted.
- **Still remove the old demos** as agreed, but keep the paid **Crispy fried chicken cutlet** (Maria's kitchen). Mux's free plan
  holds 10 videos (six uploads failed on it today), and the owner needs the room for testing. Seeding again mustn't bring them
  back. Leave `src/data/sample.ts` alone.
- Then take out the one-off `demo-media` function and what only it used.

## 4. Learn from the owner's edits

- The owner edits what Salt makes of their own test videos. On their account only, keep Salt's first version beside the one they
  publish or save, in the database: starts, words, ingredients, amounts.
- **The owner's version is the right answer.** After a handful, show them what Salt got wrong most, in a few lines, and suggest
  rules for it.
- **Nothing from these videos goes in the repo:** it's public, and they're other people's Reels. No pictures, transcripts, words
  or answers. They go when the recipe is deleted.
- Report talking and silent videos separately. Don't fit the rules to a few videos.

## 5. Faster, where quality holds

- Reading the pictures took 7 of the 12 seconds on the owner's iPhone. You've started on this ("Read the
  video's stored pictures first"): check it on the owner's phone (`client_logs`, area `split`), because an
  earlier quick way was taken out while a crash was being found. Also measure whether the video playing
  meanwhile slows it.
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).

## 6. Limits on use

Nothing limits how often one account can call the AI or upload, so one person could run up the bill.

- Limit `split-video`, `hear`, `read-recipe`, `rework`, `timing` and video uploads per account per day,
  far above what a real creator would do. Suggest numbers, with what the worst case would cost.
- Someone who hits a limit gets a plain sentence and keeps their work.

## 7. Paid recipes stay locked, checked every time

- Nothing checks this automatically: the step 1 gap was found by reading the code. Add a check that runs on
  every change to the backend and fails loudly.
- As a signed-out viewer, a fan without a subscription, a subscriber, someone whose subscription ended and
  the creator: who can read the steps, ingredients and amounts, and who gets the full video, with and
  without an intro. Search and stills too.
