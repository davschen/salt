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

Nothing else yet.

## Now: the Continue bar opens into cook mode

The rest of "what floats at the bottom is one stack" is done. Left: iOS's zoom from the bar (`ZOOMS` in `cook/continue-bar.tsx`), being tried on the simulator (`try/float`, results on `ci/float`).

## Then: the schedule leaves you room

Agreed with the owner, 2026-12-24: `prototypes/schedule`, now with three recipes to switch between. After backend's half (the words and times, "A schedule that leaves you room" in their file).

- **Two lines for each stretch, nothing under them:** "Mix and knead for 20 min", then "Start at 7:30 PM". No end time, no step numbers. The separate "Start by" line at the top goes.
- **Days are headers, never in the lines** (owner: "if there are day differences, I want them in a header section instead of in the days. I want a divider between them as well, and anything overnight should have a divider above and
  below it too"). "Today", "Fri, 12/25", at the page's left edge (label, muted), each over its own stretches. A rest that goes into another day is a band of its own between the two days, a subtle line over and under it, without the
  dotted rail: "Rest overnight", "Rest about 19 h", "Rest 3 days". All on one day: no header, it's the day you picked.
- **Edit start time**, under the two lines of a part that can move (secondary, small). It opens the sliding row you have already (`PillRow`), every half hour the rest allows, and says Done while it's open. The other times and the rest
  follow as you slide. A recipe without such a rest has no button.
- **"Ready at 7:00 PM"** at the end, not "Serve at": nobody serves dough.
- **The title goes under the header when you scroll**, not through the back button (the owner's screenshot): the page's own colour behind the button, fading out below it, as in the prototype. Look at the other pages with a floating
  back button too.
- The calendar's "Start by …" says the same start time.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. **Where subscribers came from** (Earnings): the five recipes that brought the most new subscribers this month, each with its number, and a third number on top, "Cancelled", next to This month.
   **From backend, ready** (sample data too): `useGrowth()` gives `joined`, `cancelled` and `recipes` (up to five: `id`, `title`, `poster`, `joined`), all since the 1st. `joined` can be more than the recipes add up to: the rest came from your page.
   Opening Subscribe from a recipe takes `?recipe=<id>` along (player, Home, calendar do).
2. **Creators to follow** in Search before you type anything: picture, name, how many recipes, Follow.
   **From backend, ready** (sample data too): `useCreatorsToFollow()` gives `{ creator, recipes }[]`, up to 50, without you or anyone you follow already. Whoever you follow from the list stays in it till you come back.
3. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
