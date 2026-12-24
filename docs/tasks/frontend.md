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

## Next: comments on a step

Backend's half is there:

- `useComments` gives each comment's `step` (the number as you read it; none: the whole recipe) and `moment` (seconds, to play). `countByStep(comments)` in `@/lib/comments` counts them, answers too.
- To write on a step: `addComment` with `moment: momentIn(chapters, duration, index, pausedAt)` (same file). A reply needs no moment: it goes with what it answers.
- `locked: true`: the creator's answer, for subscribers. `text` is empty, because the words never leave the server; the blurred line has to be made up. For now the sheet says "Answered. Subscribe to read it."
- Who can't watch a paid recipe can't write on its steps, nor answer there: the database refuses, so hide or swap the row. About the whole recipe they can, as before.
- News has a kind `comment` ("Ana asked about step 3 of …"), with a switch in the settings ("Comments", under your recipes). The words are plain: change them as you like.
- Sample: "Tandoor lavash" (`r-cake`) has a question on step 1 with a locked answer.

- In cook mode a small count at the right of "Step 5 of 9", only when there are any, or when you may write (then the icon alone). It opens the comments sheet with this step's only, and writes there.
- In the recipe's own comments they're all together; one on a step says "Step 3", and tapping that plays its moment.
- The creator's answer comes first under a question. Locked, on a paid recipe: their picture and "Maria answered", the words as a blurred line, and Subscribe. The row to write on a step says Subscribe too, for who can't.
- No choice to show or hide the time yet: the step is enough.

## Then: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
