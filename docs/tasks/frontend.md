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

- **Cook mode closes only with its ✕** (owner, 2026-12-24: "the cook mode should never drag to dismiss. Like, you should be locked in. Only way out is the X button"). No drag down, no swipe from the edge, no pinch, on its steps, its first page and
  Done: `gestureEnabled: false` for `cook/[id]` in `app/_layout.tsx`, for good, and out with the switch in `cook/steps.tsx` (`!hidden`). It already keeps iOS's zoom from closing it under the overview; check that nothing gives or wiggles when you pull. The ✕
  shrinks it into the bar as now.
  - What moves inside cook mode stays: a long pull puts the overview back in its button, and a drag takes the video off the full screen. On its first page, with no step behind it, the overview only bounces.
  - Android's back button goes back inside it (overview, full screen) and closes it on a step, as people there expect. VoiceOver's escape does the same.
  - Update the comments and tests that speak of dragging it down.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
