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

- **Bug: the ingredients don't unroll, they only roll back up** (owner, 2026-12-24, on their iPhone: "it doesn't animate out, just back"). In `src/ui/primitives/unroll.tsx`. Why, from reading it: opening starts its 300 ms as the list is put in, but how
  tall it is (`full`) comes later, with `onLayout`, after 19 rows have been drawn. Until then the height is 0 times something; by then the ease-out is most of the way, so it jumps there. Closing knows its height from the start. So: start opening only
  once the list has been laid out (from its `onLayout`, each time it's put in anew, not from the effect), the chevron with it. If the rows themselves still cost the first frames, put them in unseen once the page stands still. The same for everything that uses
  `Unroll` (Anytime on the calendar, a stretch that's done). Check: film it on the simulator, or on the web take the height at every frame while the phone's processor is slowed down 6 times: it must go up in small steps.
- **The time over your finger is too far from the step bar** (owner, 2026-12-24, dragging it in cook mode: "too much gap here"). In `src/ui/primitives/chapter-bar.tsx` it stands 50 up (`ROOM.above.lift`) to clear the buttons that were right above the bar;
  those are at the top of the video now. 20 between the bar and the time, as you see it (55 now): near, and still over your thumb. The same in the step editor. Other steps' timers stand there now: they fade while you drag and come back when you let go. The
  recipe player's (`below`) stays.
- **A small dark gradient under cook mode's step bar** (owner, 2026-12-24: "let's add a small dark gradient here so you can see the bars better"). In `cook/steps.tsx`, on the video card behind the bar only: `scrim`, 72 high, from nothing to 70% over the
  top 80% of it, then even to the bottom edge, so the bar stands on the dark part (over a white plate the steps to come are then 2.7:1, now about 1:1). It takes no touches, comes and goes with the bar (timer, full screen) and keeps the card's round
  corners. The step editor's bar lies on its video the same way (`create/step-screen.tsx`): the same gradient there. The recipe player has its own already.

- **Bug: pulling cook mode down shows a white gap around Home** (the owner's screenshot, 2:05 PM on 2026-12-24: "pulling down leaves gap around the edge of homepage"). iOS's zoom makes the page behind a little smaller by itself, and what's behind that is
  the window, which is white here. The zoom has no setting for it. First, small: give the window our page's `background`, in each mode and whenever it changes (`setBackgroundColorAsync` of `expo-system-ui`, there already), so that Home only looks a step
  further back, as iOS's own apps do. Look at it in both modes on the simulator, pulled halfway. If iOS puts its own white view there after all, or Home's pictures still look cut off: cook mode opens and closes with our own flight (`GrownPage` out of the
  bar, on a `transparentModal` without an animation), where what's behind stays as it is. The owner likes how it grows and shrinks now: it has to feel the same.
- **Look into: cook mode's video as it opens** (seen in the same screenshot, step 8 of 13, just opened from the bar): the card shows the very start of the video instead of step 8 ("0:00 / 0:11" is right), and over its bottom left corner lies a small second
  picture of the video's first frame, about 82 by 72. Most likely the players before their first seek, and one of them before it knows its place. Until step 8's own first frame is there, show its still (`useStills`), and nothing in the corner.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
