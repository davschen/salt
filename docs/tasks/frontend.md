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

- **A planned start on Home's bar: almost, late and missed** (owner, 2026-12-25 10:43; `prototypes/cook-schedule/planned-start.html`). His words: almost or time to start is in alert style; running a bit late only
  changes the labels; missed asks for a new time, and cook mode's steps are blocked until there is one, in the Overview. The rest is the planner's best guess. After the bank fix, before the simulator.
  - What "late" is, one rule for all of it: if you started now, when would it be ready (`planFor(recipe, undefined, now, { ready })`), next to when it was planned. Same quarter hour: on time. Up to an hour later on the
    same day: a bit late. More than an hour later, or another day: missed. One function in `lib`, with tests (the Wellington, and one with a night's rest that's missed once it would end a day later).
  - The bar, first line / second line. From an hour before, as now: "Start by 10:00 AM" / the title. The last 15 minutes: "Start in 12 min" / the title. From its time: "Time to start" / the title.
    A bit late: "Running late" / "Start now, ready by 12:45 PM". Those three stand on `timer-due` with the ink `timerColors` picks for it, turning in 300 ms.
  - Missed: "You missed the start" / "Pick a new time for Beef Wellington", back on the plain bar, with the calendar icon for the pot. It stays until there's a new time or the day is over, but never in front of a timer
    or a cook you're at. `nextEntry` and `startsLeft` let go of an entry once its time has gone by: a missed one of today has to stay.
  - The Overview, a bit late: as it is today (Ready with the new time, "Instead of 12:30 PM", "Go to step 1").
  - The Overview, missed: Ready shows the next day that can have it at the same time ("Tomorrow", "12:30 PM"), "Missed 12:30 PM" under it, and the plan for that below, dimmed as finished steps are (no checks). Nothing is saved yet.
    At the bottom "Start now" (secondary) and "Move to tomorrow" ("Move to Sun, 12/27"). Picking a day or a time in Ready does it too. Any of the three opens the steps again: "Start now" works out its times from now, as today.
  - After "Move to tomorrow" you stay in the Overview: the same time ready, a day later (or the next day that can have it), starts worked out back from it, on the calendar. It's an ordinary planned one again:
    not dimmed, "On your calendar" under Ready, "Start now" at the bottom. Home's bar goes, until an hour before the new start. The day on the button is the day it's ready: with a night's rest the start can be today.
  - Blocked is blocked from everywhere: the bar, the calendar and the notification all open the Overview, and there's no way on to the steps.
  - The calendar moves along (`setSchedule`), and so does the reminder. No extra notification for a missed one.
  - Another recipe's bar, timers and a cook under way stay as they are.
- **Then try payouts and a payment on the iPhone simulator, so that he doesn't have to** (owner, 10:40: "test payments in expo yourself and tell me when it works"). Sandbox only, Stripe's own test details and test card.
  **He said yes to two test people in salt** (11:08): one creator and one subscriber, made for this and deleted afterwards. Start the run now, beside the planned start: it waits for Macs anyway.
  - Only these two, named so that anyone sees what they are ("Test creator", "Test subscriber"), with one paid recipe from a sample video. Never the owner's account or anyone else's.
  - How they sign in on the simulator is yours, with the least that works. No password, code or key in the repo, a log or a picture: it's public. If backend has to do a part, or something refuses, say so on the board and don't
    go round it.
  - Afterwards everything goes: both people, the recipe, whatever let them in, and in the sandbox their Stripe account, customer and subscription. The planner's own test customer too (`cus_VsMIx0KW0gvZ4k`).
  1. The creator sets up payouts in the app: "Test (OAuth)" to the end, and once more from the start with "Test (Non-OAuth)". Done when Earnings says payouts are set up.
  2. The subscriber opens a paid recipe, subscribes with the test card, comes back to salt, and the whole video plays. The creator sees them in Earnings.
  3. In Stripe: what the creator got is what `creatorGets` says.
  Then tell the planner on the board, with a picture of each step.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
