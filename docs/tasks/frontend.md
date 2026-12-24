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

## Next: the schedule as a timeline

The owner, 2026-12-24, on the schedule as it is now: "Jeez this looks so bad. From the cut off title to the time picker to the three lone numbers with little descriptions. Let's remodel it. Title needs top padding. Date picker is fine.
30 minute increments can go in a scrollable horizontal list: snaps to the closest dragged number, keeps the middle one highlighted. Padded subtle full width line divider. Start timeline from cooking window 1, rest x minutes, timeline
continues to cooking window 2, etc. until serve at the intended time."

**It's drawn: `prototypes/schedule/index.html`** (`?r=duck`, `bread` or `focaccia`, `&theme=light` or `dark`, `&shot` for an iPhone's top). Match it, in tokens. The chips for times and the three numbers were my idea, and go.

- **Title:** 24 between the back button and the capitals. `pt-6` on it does nothing: `serifStyle` sets its own `paddingTop` on every serif `Text`, which wins from the class. So padding goes on a `View` round it; look for other serif
  titles with `pt-` on them, and say so in the comment on `serifStyle`. The page scrolls under the back button to the top of the screen, so nothing is ever cut at a line.
- **Times:** one row of plain text, no boxes, "7:30 PM" as one piece. The place in the middle stands still (a `secondary` pill, 104 by 48) and the row slides through it: 108 per half hour, `snapToInterval`, fades out at both sides. What's
  in the middle is `text` and medium, the rest `text-subtle`. A tick (`haptic('select')`) for each one that passes, the timeline follows once it stands still, and a tap on one brings it to the middle. A time that can't be made is
  fainter; standing on it says so and offers the earliest, in the timeline's place, as now.
- The "PM" broke off because the iPhone writes a narrow no-break space (U+202F) in "7:30 PM", so `split(' ')` found nothing. The web doesn't show it. Search for other places that take `clock()` apart, and give a test that space.
- **Line:** `Divider`, `subtle`, 20 in at both sides, 24 above and below.
- **The timeline**, from the plan in `schedule.ts`: its moments grouped into cooking windows, in a pure function with tests.
  - A window goes on until there's half an hour or more with nothing to do and nothing on the heat: that's the rest between two windows. Baking and simmering is cooking. A shorter wait stays inside its window. A step you do again
    and again (folds) is one window from its first time to its last, with "a fold every 45 min" in its small line.
  - A window: when it starts, "Cook 25 min", and small which steps ("Steps 6 to 12"). A rest: "Rest 12 h". The last line: "Serve", at the time they chose. If it rests before serving (dough cooling), that's a rest too.
  - The day stands small under a time when it's another day than the line above, so always under the first.
  - Times and lengths on 5 minutes, and they have to add up: each start is the one before plus what's between. Serve is exactly the chosen time.
  - The first line says "Now" instead of a time when you'd have to start right away.
- Look at it at the owner's size (402 by 874, 62 on top) in light and dark next to the prototype, with a recipe of one window, two and four, before it goes to them.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
