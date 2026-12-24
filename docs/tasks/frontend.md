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

- **The time over your finger is too far from the step bar** (owner, 2026-12-24, dragging it in cook mode: "too much gap here"). In `src/ui/primitives/chapter-bar.tsx` it stands 50 up (`ROOM.above.lift`) to clear the buttons that were right above the bar;
  those are at the top of the video now. 20 between the bar and the time, as you see it (55 now): near, and still over your thumb. The same in the step editor. Other steps' timers stand there now: they fade while you drag and come back when you let go. The
  recipe player's (`below`) stays.
- **Bug: pulling cook mode down shows a white gap around Home** (the owner's screenshot, 2:05 PM on 2026-12-24: "pulling down leaves gap around the edge of homepage"). iOS's zoom makes the page behind a little smaller by itself, and what's behind that is
  the window, which is white here. The zoom has no setting for it. First, small: give the window our page's `background`, in each mode and whenever it changes (`setBackgroundColorAsync` of `expo-system-ui`, there already), so that Home only looks a step
  further back, as iOS's own apps do. Look at it in both modes on the simulator, pulled halfway. If iOS puts its own white view there after all, or Home's pictures still look cut off: cook mode opens and closes with our own flight (`GrownPage` out of the
  bar, on a `transparentModal` without an animation), where what's behind stays as it is. The owner likes how it grows and shrinks now: it has to feel the same.
- **Look into: cook mode's video as it opens** (seen in the same screenshot, step 8 of 13, just opened from the bar): the card shows the very first frame of the video instead of step 8's. Most likely the player before its first seek. Until step 8's own
  first frame is there, show its still (`useStills`). (The small picture in the corner is in the video itself: nothing to fix.)

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
