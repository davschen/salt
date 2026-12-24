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

Then, on the first drawing: "I'm fine with the prototype except that the date and time look so disjointed. Also, start by <time> was so much more flexible, not as prescriptive. How do we bring that concept back." And on the second, with day and time in one block: "Fine, but it needs a
divider in between, and perhaps the highlighted date and time should be left aligned. The start and end circles should be smaller and filled, and start by text can be smaller as well."
And on the third (01:26, the newest, so **not the one block any more**): "I don't like how they're connected and how there's so much padding. Disconnect the date and time, have each be highlighted with less padding and hugging its content."

**It's drawn: `prototypes/schedule/index.html`** (`?r=duck`, `bread` or `focaccia`, `&theme=light` or `dark`, `&shot` for an iPhone's top). Match it, in tokens. The chips for times and the three numbers were my idea, and go.

- **Title:** 24 between the back button and the capitals. `pt-6` on it does nothing: `serifStyle` sets its own `paddingTop` on every serif `Text`, which wins from the class. So padding goes on a `View` round it; look for other serif
  titles with `pt-` on them, and say so in the comment on `serifStyle`. The page scrolls under the back button to the top of the screen, so nothing is ever cut at a line.
- **A day and a time:** two rows of plain text, "Sat 26" and "7:30 PM", 36 high, a `subtle` line between them (8 above and below it, 20 in at both sides). Each has its own pill at the left margin, `action` with its subtle border,
  `rounded-full`, **as wide as its words with 12 at both sides**. The pill stays, the row slides under it with 4 between two: steps aren't all as wide, so `snapToOffsets` from the measured widths, and the pill's width follows from one to
  the next while it moves (on the UI thread, a transform or a clip rather than real width if it stutters). The rows fade out at the right, and what's before the pill is gone. What's in it is `on-action` and medium, the rest `text-subtle`.
  The last day and the last half hour can reach the pill too. Touch areas at least 44 high. A tick (`haptic('select')`) for each one that passes, the plan follows once it stands still, and a tap on one brings it into the pill. What can't be
  made is fainter; standing on it says so and offers the earliest, in the timeline's place, as now. VoiceOver: each row is one adjustable control.
- The "PM" broke off because the iPhone writes a narrow no-break space (U+202F) in "7:30 PM", so `split(' ')` found nothing. The web doesn't show it. Search for other places that take `clock()` apart, and give a test that space.
- **Line:** `Divider`, `subtle`, 20 in at both sides, 24 above and below.
- **The timeline**, from the plan in `schedule.ts`: its moments grouped into cooking windows, in a pure function with tests.
  - A window goes on until there's half an hour or more with nothing to do and nothing on the heat: that's the rest between two windows. Baking and simmering is cooking. A shorter wait stays inside its window. A step you do again
    and again (folds) is one window from its first time to its last, with "a fold every 45 min" in its small line.
  - **Only the two ends have a time.** First: "Start by Sat 6:45 AM", last: "Serve at 7:30 PM", both `body-strong` with a filled dot of 8 on the rail. The start is the plan's first moment, down to a quarter of an hour, so there's always some slack; without the day when it's today, and "Start now"
    when it's now. In between only how long: "Cook 10 min" with small which steps ("Steps 1 to 5"), "Rest 12 h". No clock times there: it's a deadline to start, not a list of appointments, and cook mode's
    timers say when a rest is over. If it rests before serving (dough cooling), that's a rest too.
  - Lengths on 5 minutes, and half hours above 3 hours.
- Look at it at the owner's size (402 by 874, 62 on top) in light and dark next to the prototype, with a recipe of one window, two and four, before it goes to them.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
