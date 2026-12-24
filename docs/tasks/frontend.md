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

- **While a timer runs, the step you're on comes first, and what's next under it** (owner, 2026-12-24: "those next steps should be underneath the current step and description"). In `cook/steps.tsx`: "Step 5 of 9", its words and its
  ingredients, as on any step, then `Next` with its picture, and under that `Meanwhile` ("While you wait") when there's something to do. 24 above each. A step's words don't jump any more when the timer starts or ends. ("Next, on Sunday" comes
  from backend.)

Nothing right now.

## Now: the Continue bar opens into cook mode

The rest of "what floats at the bottom is one stack" is done. Left: iOS's zoom from the bar (`ZOOMS` in `cook/continue-bar.tsx`), being tried on the simulator (`try/float`, results on `ci/float`).

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24, to be measured on the owner's phone (`client_logs`, area `feed`): done when a quick row of ten has no stall over 25 ms. Then `swipe-watch.ts` goes.
