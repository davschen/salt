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

- **A recipe just posted shows a gray box until you restart the app** (owner, 2026-12-23, "Crispy air fryer Peking duck"). It was linked at
  20:44:44 UTC and Mux had the video ready at 20:45:37, but the app asked for its links at 20:44:45, got links that didn't work yet, and
  never asked again. `publishPost` counts it as live as soon as it's linked.
  - **The creator sees their video at once:** until Mux is ready, the post plays the copy on their phone. Keep it in
    `usePendingUploads` until then, check every few seconds, and only then swap in Mux's, without a gray moment.
  - **Nobody else sees it before it can play:** not on Home, in search, on their page or by a link.
  - Remember when it was ready on the recipe, and give out no links before that. `announce` waits inside the function, which can be
    stopped halfway: have something else catch it (Mux's own message, or a look when links are asked for).
  - Closed the app meanwhile? On the next start it shows as soon as it's ready, without a restart.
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
