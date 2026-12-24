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

- **No timers at all on a recipe full of waits** (owner, 2026-12-23: "why didn't the agent insert any timer steps?"). Their milk bread (recipe `19367771…`, `private.edits` key `post-19367771…`): the
  steps say "rise 1-2 hours", "rise again 30-45 minutes", "bake 25-30 minutes", and every step got null. `timing` answered 200 in 1.5 s and logged nothing, so the model did
  answer and `readAnswer` threw it all away. My guess: it left out the empty intro, so there were 6 entries for 7 steps, and one thing wrong drops every timer, silently.
  - **Match by step, not by count:** each entry says its `position`; what's missing is null, what's broken is only that step. Don't send the intro, or any step without words.
  - **A bad answer isn't "no timers".** When nothing comes back though a step's words give a time (a number with min, hour or day), ask once more, and log what was wrong with the
    answer (how many entries, which check failed; never the words).
  - The app takes nulls for an answer today and only tries again when the words change. Tell it when the read failed, so it tries again by itself a little later and before publishing (`useTimings`).
  - Then read this recipe again and save its timers, so the owner sees them without uploading it again. It's also the test: 1 to 2 h, 30 to 45 min, 25 to 30 min.
- **The description isn't one** on that same recipe: "This pre-cooks the flour so the rolls stay extra soft and moist." is a remark lifted from step 1. It should say what the dish is; when the
  recipe has no such line, write one from it.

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
