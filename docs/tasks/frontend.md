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

- **A missed start: "Reschedule", with the calendar's own drawer** (owner, 2026-12-25 11:21: "the button should say reschedule and pull up the calendar drawer from homepage. after rescheduled, only button should be start now").
  It takes the place of "Move to tomorrow", and of the day it proposed.
  - Missed, at the bottom: "Start now" (secondary) and "Reschedule" (primary). It opens the drawer Home's calendar button opens (`AddDrawer`, `openDrawer(entry.id)`) on the entry you missed.
  - The drawer saves at the tap, as it does. Once the entry has a time that can still be made it's an ordinary planned one: nothing dimmed, "On your calendar", and only "Start now" at the bottom. That's there under the drawer already;
    Done closes it. Closed without a new day: still missed.
  - Best guess for the drawer's words while it's missed: "You missed the start. Tap a new day" in the place of "Tap the day again to move it to Anytime". Tapping the missed day itself offers the earliest time it can still be ready, as for any day
    that can't be made, and never sends it to Anytime. Another meal of the same day is fine if it can be made.
  - Ready proposes nothing any more: it shows what you missed ("Today", "12:30 PM", "Missed" under Ready), and its two buttons still pick a new day or time by themselves. The steps below are dimmed, without start times.
  - No toast "Moved. We'll remind you ...": the drawer says "Start by ...". Not on the calendar (a time kept on this phone only): it's added with the first day you tap.
  - The root's drawer is under cook mode, as `SafetyFlow` was: it needs its own there, and a feature can't import another one, so what they share goes to `lib`.
- **A day in the calendar's week scrolls only when it's overfull** (owner, 2026-12-25 11:21). `DayColumn`'s `ScrollView` always takes the finger and bounces: `scrollEnabled` only when its cards are taller than its box (more than 1 point),
  so that a drag there moves the page. The fade under the date only then too. Look at the other `ScrollView` inside that page as well (`calendar-screen.tsx`, about line 263).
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
