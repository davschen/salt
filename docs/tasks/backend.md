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

- **A range rings at its start.** The milk bread's new timers came out halfway: "1-2 hours" is 1 h 30, "30-45 minutes" 38 min, "25-30 minutes" 28 min. The prompt says `wait` is the lower number, so
  that you look in time; the model doesn't always listen. Make it so in `round()` (with a `min` and a `max`, `wait` is the `min`), and put this recipe's right.

## Next: the best-looking shot is the thumbnail

The owner, 2026-12-24: "add an instruction to whichever agent is in charge of video thumbnails to pick the most aesthetic shot in the video". Nobody is in charge today: `play` asks Mux for
`thumbnail.jpg` without a time, which is whatever happens to be in the middle.

- **Pick it while the recipe is being made,** from pictures the phone has already sent or made; it never holds up the steps or posting. One question of its own, after the split: don't add
  it to `look` or the splitter's rules, which are scored.
- **What it's told** (the owner's wording, 2026-12-24): *Pick the one picture that would make someone hungry enough to tap. Best is the finished dish, close up, sharp and well lit, filling the
  frame. If the video never shows it finished, pick the best-looking shot of the food being cooked. Not raw ingredients, a face or someone talking, hands in the way, words on screen, blur, or an empty
  pan. The food has to be in the middle, because it gets cropped (4:5 and a square).* No examples of what looks good (steam, a cheese pull): the owner took them out.
- Few pictures, small ones: say 20 to 30 that differ, leaving out those with words on screen (`looked` knows) and those right at a cut; then the best three bigger, if the small ones aren't
  enough to tell. Say what one costs in `docs/limits.md`.
- **Keep the moment** with the recipe (`cover_at`, seconds) and sign it into the poster's link, as the steps' stills do. No answer: the middle, as now. Everywhere a poster shows gets it: Home, Profile,
  tiles, the calendar, notifications and emails. On a paid recipe too: it's one still.
- The owner's own recipes get theirs as well, once.
- Only what salt picks, for now. Choosing your own is a screen nobody has designed: that's for later, with the owner.

**Done when** the owner looks at their Profile and every tile makes them hungry. Look at the picks yourself first, on a handful of videos, once.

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
