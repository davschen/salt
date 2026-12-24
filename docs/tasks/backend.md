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

- **At 100% your post is there** (`src/data/pending.ts`). The owner: "After publishing, the uploading percentage stays at 100 for a few seconds before we see anything. At 100, it should be visible. If there's a part of the process that
  we're not counting, add it." There is: 100 only means the last byte has left the phone. Their last post (07:36 UTC, 2026-12-24, from the logs): then came Mux's own "got it", 0.7 s of `attach`, and about 2 s of fetching every list again
  (`await queryClient.invalidateQueries()`), and only then the post.
  - **Don't wait for the lists.** We have the whole recipe and its video on the phone: once `attach` is done, put it in the lists that are open (Home, their profile) ourselves with `holdMedia`, take the uploading card away in the same
    breath, and fetch the lists behind it. No blink and no double when the real one comes in.
  - **Count the rest.** The bytes are 0 to 90. From there it goes on, slower and slower, towards 99 while Mux answers and `attach` runs (about 3 s), and 100 is the moment the post shows. It never goes back, also after Try again. The same number
    for Home's card and the tile on Profile. If the upload was done before they tapped Publish, it starts at 90.
  - **Measure it:** log each post's parts in ms (saved, last byte, answered, linked, shown) as area `post`, so next time we don't have to work it out from the server.
  - Done when 100 and the post come together on the owner's phone, also with a video that finished uploading long before Publish.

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
