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

## Next: what's left of the creator tools

The owner's list (doc "Creator gaps", 2026-12-20); frontend's file has what each one looks like. All of its "now" is built. Your half, in this order:

1. **Share a clip, waits for the owner** (on their board, 2026-12-24): 15 seconds out of a posted video, upright, with "Full recipe on salt", as a file the phone can save. Only the creator can make one of a paid recipe, and not past what's free.
   What Mux can do (its docs): cut a clip out of a video, lay a picture over **all** of it, and give it as an MP4. It can't show the picture only at the end, nor join a card on. A clip takes one of the free plan's 10 videos until it's deleted
   again; basic encoding is free, the MP4 a fraction of a cent. So: words over the whole clip can be built now. A card at the end needs a service that edits video, or doing it on the phone, which Expo Go can't.
2. **Patreon, waits for the owner** (a Patreon developer account): "Already a member on Patreon? Connect Patreon" gives a creator's paying Patreon members their recipes here, as the Substack list does now (`linked_memberships` has room for
   it). Prepare nothing yet.
3. Only when creators ask: recommendations between creators, gifts, and web pages that search engines find.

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
