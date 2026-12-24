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

- **Don't hold finished work back for the simulator** (the owner, 2026-12-24, about "GitHub has no free Mac": "is that really a blocker to testing on an iPhone? Gotta be a better way besides waiting"). Their iPhone is the test: nobody else has
  the app yet. Put what's waiting on `try/float2` (the pickers, the overview out of its button, the timers' words) on `feature/backend` now, once `npm run check` and a look in the browser are fine, and say on the board that it hasn't been
  seen on an iPhone. From now on the simulator runs beside it, never before it: for what's hard to tell from the owner's words. A run that has waited 10 minutes for a Mac: go on without it. Something breaks on their phone: put the
  last good version back first, then fix.


## Now: the Continue bar opens into cook mode

The rest of "what floats at the bottom is one stack" is done. Left: iOS's zoom from the bar (`ZOOMS` in `cook/continue-bar.tsx`), being tried on the simulator (`try/float`, results on `ci/float`).

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24, to be measured on the owner's phone (`client_logs`, area `feed`): done when a quick row of ten has no stall over 25 ms. Then `swipe-watch.ts` goes.
