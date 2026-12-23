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

- **An ingredient is listed twice when it's only used again** (owner, 2026-12-23; the rule is agreed with them). Nothing was pasted, so it's the
  split, not `place.ts`. In their last post (`09361ab9`) five things came back in a later step, each with the very same amount. `INGREDIENTS`
  says "listed at the first only" already, but Salt writes a step at a time and doesn't look back. So make it answer, and let the code decide:
  - **When an ingredient was listed at an earlier step, the answer has to say which it is:** the same food coming back (and from which step), or
    more of it. The code drops the ones that are the same, and any repeat that doesn't say.
  - **The test, for `rules.ts`:** does the cook use what's already prepped or cooked, or get more of it out? Chopped shallot going into the
    pan, seared steak being sliced: the same. Butter in the pan, then more butter in the sauce, or another pinch of salt: new.
  - **Can't tell? The same.** A doubled amount spoils the shopping list; a missing second one is a small miss. The same amount both times is a
    strong sign of the same food.
  - Used in parts later (some herbs in the sauce, the rest on top): once, at the first step, with the whole amount.
  - Names may differ a little ("herbs", "chopped herbs"), so the step it came from counts for more than the name.
  - Something listed under a new name for what was made earlier ("the sauce") isn't an ingredient either.
  - Merging and splitting steps (`rework.ts`) keep to it too. A quick look at two or three of the owner's own videos is enough.
- **A video can be 10 minutes at most** (owner, 2026-12-23): the app says so when one is picked (frontend). The server holds to it too:
  `attach` refuses and deletes a longer one (10:05 is fine), and `hear`, `look` and `split-video` don't take more than that. Say it in
  `docs/limits.md` with what the longest one costs.
- **The storyboard for everyone who may watch the video** (for the frontend's "skipping ahead without a wait"). `video`'s `storyboard` only answers
  a recipe's own creator. Give it by `watchable` too. Someone who isn't subscribed gets none: it shows the whole video.
- **Let the owner go through payouts again.** They added `STRIPE_PUBLISHABLE_KEY` (2026-12-23), but finished Stripe's old page earlier today,
  so Earnings says "Payouts are set up" and the sign-up inside salt never shows. Unlink their sandbox account: `stripe_account_id` empty and
  `payouts_ready` off for the owner's profile only. The next account needs a new idempotency key: `account-v2-<id>` was used today with
  other details, which Stripe refuses. First check with a session of your own that the key works, then tell them on the board to try.
- **(From the frontend) What's still missing for payouts:** after the sign-up inside the app closes, let `payouts`' GET also answer `missing`,
  a few plain words from the account's requirements ("a bank account"), so the app can say it. Today it only says `ready`.
- **(From the frontend) `Media.hue`** isn't used by any screen any more; drop it when convenient.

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

- Reading the pictures took 7 of the 12 seconds on the owner's iPhone. You've started on this ("Read the
  video's stored pictures first"): check it on the owner's phone (`client_logs`, area `split`), because an
  earlier quick way was taken out while a crash was being found. Also measure whether the video playing
  meanwhile slows it.
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
