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

- **"Rest until Sunday"** (the owner, 2026-12-24, about cook mode: "if the day of the week is upcoming, just say 'Rest until Sunday' for example. If it's like next Sunday or later then you can say the date"). On the button, in the ring, on the
  Continue bar and in the notification: today a time ("Rest until 8:15 PM"), tomorrow "Rest until tomorrow", within the next six days only the day's name, from seven days on "Rest until 1/3". No time with another day: the timeline has it.
  What comes after it the same way: "Shape on Sunday", "Shape tomorrow". And over the next step under a long timer (owner): "Next, at 8:15 PM", "Next, tomorrow", "Next, on Sunday", "Next, on 1/3". That line is `Next` in
  `cook/steps.tsx` (`when(at, now)`): change it along with your words, one helper for all of them.
- **"5 h" is "5h"** (owner), in `duration`, so everywhere: "Rest 5h", "Rest about 19h", "Roast for 1h 15m". My guess for the rest: with hours the minutes get an m ("1h 15m"), alone they stay "45 min"; days stay "3 days". Reading "5 h" when
  someone types it still works.

## First: a schedule is a calendar entry

The schedule page goes into cook mode's overview (`docs/tasks/frontend.md`, "First"), and the owner wants its time "inherited from the calendar if it was added", with "Add to calendar" where "Set schedule" was (2026-12-24). So there's one plan, not two:

- **On the calendar, the entry is the schedule:** its day and time are when it's ready (`readyOf`), for cook mode, the calendar and the reminder. Changed in one, it's changed in all. Several entries of a recipe: the next one that isn't over. One in
  Anytime has no time yet: "Add to calendar" gives that one its day instead of adding a second.
- **The start you chose goes with it** (`begins`, now only on the phone in `cooks.ts`): a column on `calendar_entries`, so "Start by" on the calendar and the reminder say the same.
- **The reminder comes from the entry:** "Time to start" for every planned recipe that takes a schedule (`isLong`), also when it was added from Home or the calendar, which today reminds you of nothing. Moved or taken off, the reminder follows.
  Once you've started, none: cook mode's timers take over.
- **Not on the calendar:** what you pick stays on the phone for next time, without a reminder.
- **Starting doesn't move the entry.** A cook under way keeps the time it was planned for; only you change it.
- For the frontend: one hook that says when a recipe should be ready, its chosen start and whether it's on the calendar, and one call that adds or moves it. Whoever set a schedule before this keeps it, and its reminder.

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
