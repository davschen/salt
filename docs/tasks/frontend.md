# Frontend builder: tasks

Every screen and how it looks and feels. Do them in order, one at a time. How two builders share one branch
is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`: add your own line there
first. Take a task out when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/frontend` on the owner's board first (`CLAUDE.md`).

For the new-recipe screen, what the owner said since (`docs/handoff.md`, session log) wins over
`prototypes/recipe-overview/`.


## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **First of all: the ingredients in the overview still jump open** (owner, 2026-12-25, for the third time: it "stalls a little then instantly expands after I tap it"). Both fixes so far went after when it starts. The cause is something else, measured now in the web export,
  frame by frame (402 by 874, `/cook/r-gnocchi`, 14 ingredients, before you start):
  - **The part you can see is over in one frame.** The 300 ms are for the whole list, 630 high, but under the row there are only about 95 to 137 of the screen left before the button bar (400 while cooking). Opening starts fast (ease-out), so the first frame is already 96
    high: the room is full, and the other 280 ms happen below the screen. Closing ends slowly, so its last 100 are spread over six frames, which is why closing always looked fine. `Unroll`'s earlier check measured the list's whole height, and that does go up in steps.
  - **The stall** is everything before that frame: the tap renders the list, waits for its layout, then for two more frames. 65 ms on a fast computer, more on a phone. React's own commit also holds Reanimated's frames back (`pauseReanimatedCommits` in its
    `ReanimatedCommitHook`), so state set at the tap costs the first ones.

  What to do (planner's best guess), in `useUnroll` and `Unroll`, so the finished stretches and the calendar's Anytime get it too:
  1. **Time what's seen.** At the tap, measure from the row's bottom to the bottom of what's visible (above the button bar): `room`, never more than the list. The height goes 0 to `room` in 300 ms, and only then to its whole height, at once, under the screen's edge. Closing the
     same backwards: to `room` at once, then to 0 in 220 ms. If the page is scrolled meanwhile, it finishes at once.
  2. **Start at the tap.** The list is there and measured before anyone taps: put in once the page has landed, 0 high, out of reach for fingers and VoiceOver. The press starts the animation itself, chevron too; React's state (`expanded`) follows and re-renders nothing big.
  3. The words are fully there after the first third, so you see lines rolling out and not only a fade. Reduce Motion as now.

  **How to know it's fixed:** each animation frame after the tap, log the row's bottom and the list's height, cut off at the visible bottom. The first change comes within 3 frames, and what's seen changes over at least 12. Keep that as a browser test with 14 ingredients, before you
  start and while cooking. Then record it on the iPhone simulator and count the frames there as well, and put both numbers in the handoff. Don't call it done on the browser alone: that's how it slipped through twice.
- **Cook mode: a new step's words start at the top** (owner, 2026-12-25: "when prev step is finished, next step's cook mode description should scroll to the top"). The `ScrollView` with the step's words in `cook/steps.tsx` stays the same one from step to step, so it keeps how far
  you'd scrolled. Put it at the top, without a scroll you can see, whenever the step on screen changes: finished, with the arrows, from the Overview, back to your timer (planner's guess: all of them, not only finished). It stays where it is while the step stays the same: a timer that
  starts or ends, the next round, a comment you've written. Most likely one line: `key={i}` on that `ScrollView`. `Swap` draws it
  again in the same place, so React keeps it, scroll and all; with the key it's a new one, put in while the words are away between two steps, so nothing jumps. Do it with the ingredients. Test: scroll down, finish the step, at the top.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
