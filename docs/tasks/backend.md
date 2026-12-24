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

- From frontend, no hurry: the schedule's new screen is in. `fromTo` and a stretch's `about`, `again` and `overnight` aren't used by any screen now, so they can go.

## Now: cook mode knows the schedule (the words and the sums)

Agreed with the owner, 2026-12-24. **A timer is a rest in your schedule**, said in the same words on the schedule, the overview, a step, its timer, the Continue bar and the notification. The look: `prototypes/cook-schedule` (`index.html` the
overview at three moments, `repeats.html`, `timer.html`; the header in `timer.html` is not what was chosen). Frontend builds on this, so it comes first. Pure functions in `src/lib`, with tests, and one source for the words.

1. **Repeats are said, always** (owner: "repeats are not mentioned in the timeline. That's very important that they do get included, especially for stretch and folds").
   - The same thing in steps that follow each other: "Stretch and fold twice", "Fold 3 times". A step that says to repeat an earlier one ("repeat one more time") counts as that one. The owner's dough has two such steps, and shows only "Fold".
   - **Each time is an entry of its own, inside the stretch** (owner: "I want each stretch and fold, or more broadly repeated step, to get its own section, but perhaps indented so we know it's part of a greater step"). The stretch says how
     often, "Fold 4 times", and holds "First fold", "Second fold" and so on, each with its start, its step if it has one of its own, and whether it's done (when), now or to come; and the rests between them, with the timer that runs. For a
     pair of verbs: "First time". Steps that follow each other without a wait: the second one starts "Right after". These starts are said to five minutes, not a quarter of an hour, so that equal gaps look equal (1:00, 1:50, 2:40, 3:30).
     In cook mode and on the Continue bar: "Fold 3 of 4".
   - A repeat is never dropped for a longer verb: "Mix and fold twice".
   - `does` may be a pair that belongs together: "Stretch and fold". Read the owner's dough again.
2. **The overview's timeline:** every stretch with its steps, and whether it's done (when), now, or to come; rests too, with the timer that runs for it. A recipe without rests is one stretch: then only its steps. Keep when a step was finished
   in the cook. Where you are is one place, also when two timers run: the step you're on.
3. **What a wait is for:** for any step with a timer, until when it rests by the plan ("Rest until 8:15 PM") and what comes after it ("Stretch and fold at 8:15 PM"). Without a schedule: "Start 30 min", and what comes next without a time.
   Heat isn't a rest: "Bake until 6:40 PM".
4. **The name of the stretch a step is in** ("Mix and knead"), for the top of the step. Null for a recipe with only one.

## Next: comments on a step

Agreed with the owner, 2026-12-24: "give advice to others, ask a question to the creator, generally increase interactivity and community."

- **A comment keeps a moment of the video, never a step's number** (`comments.at`, seconds, null for one about the whole recipe). Its step is whichever one has that moment now, so merging, splitting and moving steps need nothing. Paused on
  something: that moment. Otherwise the middle of the step, so that a cut moved by a second doesn't carry it to the next step. Replies go with what they answer.
- **Who writes:** on a paid recipe, on a step, its subscribers and its creator. On a free one anyone signed in, as now. In the database, not only on the screen; the limits, blocking, reports and taking down as for every comment.
- **Who reads:** everyone sees them all, except that on a paid recipe **the creator's answers are locked** for who doesn't subscribe: they learn that the creator answered, not what. The words never leave the server (`remote`, search, news and
  pushes too); test it as the paid recipes are.
- For a recipe: how many comments each step has, in one question with the comments.
- The creator's news says where: "Ana asked about step 3".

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

- Reading the pictures took 7 of the 12 seconds on the owner's iPhone. You've started on this ("Read the
  video's stored pictures first"): check it on the owner's phone (`client_logs`, area `split`), because an
  earlier quick way was taken out while a crash was being found. Also measure whether the video playing
  meanwhile slows it.
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
