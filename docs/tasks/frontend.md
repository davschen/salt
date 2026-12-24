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

**From backend, ready.** `stretchesOf(recipe, plan)` gives the lines:

- `words`: "Mix and knead", "Roast for 1 h 15 min", "Fold every 45 min, 4 times", "Rest about 19 h", "Rest overnight". Use it as it is.
- `start`: when to start it, on the quarter; `dayHeading(start, now)` is the header it goes under ("Today", "Tomorrow", "Sat, 12/26"). For "Ready …": `when(ready, now)`, "tomorrow at 7:00 PM". Tomorrow is said everywhere already. `steps`: it's something to do; none: a rest.
- `between`: a rest that goes into another day, the band between two days.
- `part`: only on the first stretch of what can move: Edit start time goes there. `part.choices` are the times for the row (that day's half hours; now, or an odd time, is in it too), `part.at` the one it has.
- **Choosing one:** keep `begins` next to `ready` in the screen, `{ [part.step]: minutes after midnight }`, and give it to `planFor(recipe, cooking, now, { ready, exact: true, begins })`. Start it from `cooking?.begins`. On Set schedule save it with `readyAt`: `keep(() => ({ readyAt, begins, reminders: [] }))`. The reminder and the calendar follow; a time that no longer fits is left aside, not lost.
- **The pickers' limits:** `readyOn(recipe, cooking, now)` once, then ask it for a day ("2026-12-26"): `{ first, last }`, on the quarter hour, or null when it can't be ready that day. Everything in between works; it covers two months. For the start, the limits are the ends of `part.choices`.
- When the new screen is there, `from`, `to`, `about`, `again` and `overnight` of a stretch, and `fromTo`, can go.
- The timer of any long rest, not only a night, now ends when the schedule goes on (`steps.tsx`, one line).

Agreed with the owner, 2026-12-24: `prototypes/schedule`, now with three recipes to switch between. After backend's half (the words and times, "A schedule that leaves you room" in their file).

- **Two lines for each stretch, nothing under them:** "Mix and knead", then "Start at 7:30 PM". Minutes only where the recipe gives them ("Roast for 1 h 15 min"); no end time, no step numbers. The separate "Start by" line at the top goes.
- **Days are headers, never in the lines** (owner: "if there are day differences, I want them in a header section instead of in the days. I want a divider between them as well, and anything overnight should have a divider above and
  below it too"). "Today", "Tomorrow", "Sat, 12/26", at the page's left edge (label, muted), each over its own stretches. A rest that goes into another day is a band of its own between the two days, a subtle line over and under it, without the
  dotted rail: "Rest overnight", "Rest about 19 h", "Rest 3 days" (10 over the words, 12 under them). All on one day: no header, it's the day you picked.
- **Edit start time**, at the right of the first stretch's two lines, for a part that can move (secondary, small; a long line wraps before it reaches it). It opens the phone's own time picker, with only the times the rest allows. The other
  times and the rest follow. A recipe without such a rest has no button.
- **The day and time at the top are the title** (the owner chose it): "When should it be ready?" small above it (label, muted), then two lines in the title's serif, "TOMORROW" and "7:00 PM", each with a chevron. The chevrons: 24, `strokeWidth` 2, the text's own
  colour, their middle on the middle of the capitals (the owner found them too thin at first, then low; iOS sets our capitals high in their line, so measure it on the simulator); one points up while its picker is open.
  Tap the day: the phone's own calendar. Tap the time: its own wheel, by the quarter hour. Each floats under both lines, so what you're changing stays in view, and the title and the plan follow at once; tapping beside it closes it, there's
  no Done. Our action colour as the tint, dark like the page. **Only what works can be picked** (owner: "any
  chance that we can limit the time picker to only be able to select times that work?"): the calendar greys out days it can't be ready on, and the wheel has the day's first and last time as its limits (iOS greys the rest and rolls back
  from it). Another day where the time doesn't work: the nearest that does, at once in the title. So "It can't be ready by then" and its button go from this page.
  How it should look open: `prototypes/schedule/index.html?show=day` (`time`, `start`). `PillRow` goes.
- **"Ready at 7:00 PM"** at the end, not "Serve at": nobody serves dough.
- The calendar's "Start by …" says the same start time.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
