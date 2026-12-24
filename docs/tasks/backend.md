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

- **The schedule changed after you began it** (the owner, 10:02 to 10:17 Chicago, 2026-12-24). Read "A schedule that leaves you room" again: no made-up minutes in the words (3: "Mix and knead", not "for 20 min"), "Tomorrow" across the app (6),
  and the first and last time that work on each day (7). The look is settled and frontend waits for your half.

## Now: a schedule that leaves you room (the words and the sums)

Agreed with the owner, 2026-12-24. The look: `prototypes/schedule` (duck, dough, bread). Frontend builds the screen on what you make here, so this comes first: all of it pure functions in `src/lib`, with tests. Their words: "before [the
overnight rest], you could start at any time you want. I think giving a time suggestion is too prescriptive"; "the time should be set to a default that makes sense (after work and a quick din for most ppl, let's say start prepping at 7:30
if there's leeway)"; "knowing the steps doesn't do anything for me"; "3:55 to 4:00pm is too prescriptive too".

1. **Parts.** A rest that can stretch cuts the plan in two: a night, or a wait of 6 hours or more. What's before it moves as one, its short rests and all; what's after it stays tied to the ready time. Shorter rests never stretch (a dough
   would rise too long). How far it goes: the recipe's own range, else a fifth either way (20 h: 16 to 24). Two such rests make two parts that move.
2. **When a part that moves starts:** 7:30 PM the evening before, or as near to it as the rest allows; done by 10:30 PM, never before 7 AM. Already past it today: now. The cook remembers a time you choose, one for each part; a new ready
   time keeps it while it still fits. The reminder to start goes by it.
3. **What a stretch is called:** what you do, and no minutes we made up. "Mix and knead": the two verbs that take the most time (hands and heat), in the video's order, each once; one is fine. The owner: "if it doesn't say that in the
   recipe, we can just say the verb instructions and the start time". So `handsOn` and `about` stay for the sums only and never show. Minutes show where the recipe gives them and they are the point: when what takes longest is on the heat,
   it stands alone with its time ("Roast for 1 h 15 min"); something done again and again says how often ("Fold every 45 min, 4 times"). No verb at all: "Steps 1 to 5", the only place step numbers still show.
   A guess still decides when to start, so plan guessed cooking a quarter longer: better ready early than late.
4. **The verb has to be something you do.** `verb` says what goes on while a timer runs, so "ball it, 3 hours before baking" is Rest, and its stretch would have no name. Have the reader (`_shared/timing.ts`) also give what you do, one plain
   verb that makes sense on its own ("Shape", "Rub", "Roast"), for every step, and read the owner's four posted recipes again. This is the timers' question, not the splitter's rules, and it runs after the split, so nobody waits for it.
5. **Starts are said to the quarter hour**, always the earlier one (cook mode's own timers stay exact). A rest of 6 hours or more: whole hours, "about 19 h". Shorter: as it is.
6. **Days:** the screen puts each day's stretches under a header ("Today", "Tomorrow", "Sat, 12/26"), so a start is only a time. Say which rests go into another day: they stand between the days. The owner: "any time the next day is tomorrow it should say that", so in `dayName` and
   `dayAndTime`, for the whole app: "Ready tomorrow at 7:00 PM".
7. **The times that work, by day:** the first and last time it can be ready on a day, to the quarter hour, or null (the pickers' limits, in place of trying every half hour). With today's sums they're one unbroken stretch on every day
   for every long recipe, tried at 9 AM, 3 PM and 9 PM; keep it so and test it. Quick enough for the days of a month.
8. **A bug on the way:** a rest of 3 h shows as 2 h 55, because a stretch is made at least 5 minutes long (`stretchesOf`) and takes that from the rest.

Try the words on every long recipe there is, the sample ones too, and show the owner the list in `docs/handoff.md` if any reads oddly.

## Next: what's left of the creator tools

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
