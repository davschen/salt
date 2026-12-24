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

- **Cook mode: arrows at the top right, Overview at the bottom left** (owner, 2026-12-24: "in cook mode, you can't go forward a step if you've already completed it, only back and then forward to your current step", then "my inner sense of balance is
  thrown off by Overview being so big in the top right corner. Back and forth arrows in the top right corner, Overview comes down to bottom left"). Picture: `prototypes/cook-schedule/steps.html` (now, his idea, looking back).
  - **Top right:** back and forward in one glass shape of iPhone's, as Mail has for the last and next message: 46 high like Close, each arrow at least 44 to tap ("Previous step", "Next step, to look"). Always both; dimmed on the first and the last step.
  - **The arrows only look.** They go one step at a time through all of them, also ones you haven't done yet. Nothing is marked done, no timer starts or stops, and your place stays (what's saved, the bar on Home, the dot in the overview).
  - **The big button moves you.** At your place it's as now ("Next step", "Rest until 8:15 PM", "Finish early", "Done"). Anywhere else it's "Back to step 5", or "Back to timer" when your place is waiting. No "Go to step 5" from a step you're only looking at.
    A tap on a step in the overview, on "Next" under a timer or on a timer's banner still makes that your place.
  - **Bottom left:** "Overview", `secondary`, as high as the big button, in place of Back. The page grows out of it there and shrinks into it, so a long pull down follows your finger home (`GrownPage`'s `place` from the left and the bottom).
  - "+1 min", which took Back's place when this step's timer rang, goes in the banner on the video that other steps' timers have (`DoneBanner`, without "Go to step"). So Overview is always there.
  - The words between Close and the arrows keep clear of both.
  Tests: back three, forward five, nothing marked and your place the same; "Back to step 5" from each side; the first and the last step.

## First: the schedule page goes, the overview is the schedule

The owner, 2026-12-24: the row that opens the schedule "is very confusing now that the overview IS the timeline page. I think a marriage needs to happen", then "yes, it's A, for sure" and "the time is inherited from the calendar if it was
added". Pictures: `prototypes/cook-schedule/overview.html` (`?s=cta`, `?s=pick`). Backend's half first (`docs/tasks/backend.md`, "A schedule is a calendar entry"); the page itself you can build now on what's there.

1. **Order: Serves, ingredients, Ready, the timeline.** Each control stands over what it changes. Dividers as now.
2. **Ready is a row like Serves:** "Ready" on the left, the day and the time on the right, 8 apart: two of iPhone's own glass buttons, as large as our `sm` (see 2b). Pick, and the timeline under it moves at once. Under "Ready" one caption, the
   first that's true: "Instead of 7:00 PM", "On your calendar", "If you start now".
2b. **The pickers feel like glass, and are dark** (owner, 2026-12-24: "color bug with chevron. Remember cook mode forces dark. Also, why don't these pickers feel like liquid when they present, like the rest of Liquid Glass does?").
   - Not liquid: Apple turns a glass button into the popover that opens from it, and ours opens from a picker at 2% opacity over a title, so there's no glass to turn into anything. The day and the time become real glass buttons (`Button` with `glass` in
     `@expo/ui`, saying "Tomorrow" and "7:00 PM"), each opening iOS's `Popover` with Apple's calendar or wheels in it. SwiftUI's wheels know no quarter hours: put the picker we have now in it (`display="inline"` / `"spinner"`, through `RNHostView`), so only times
     that work can be chosen, as now. No arrow. If it still only fades on the simulator, morph it with `GlassEffectContainer` and one `glassEffectId` for the button and the panel. If neither works out in about an hour, tell the planner.
   - The colour: the popover follows the phone's mode, light here, while the accent is cook mode's cream. It has to be dark, like all of cook mode: `themeVariant` on the picker doesn't reach the popover, so set it where the popover is shown
     (`colorScheme` / `preferredColorScheme`). Look at it with the phone in light mode: glass, month, chevrons, the chosen day. The same for whatever else iOS opens over cook mode: its alerts and menus.
   - `PickOver` on iOS goes with this; Android and the web keep theirs.
3. **A start you can change is a button in its line:** "Start at" and the time as the same glass button, in place of "Edit start time" (only where there's more than one time, as now). The rule: a time in a button can be changed, a time in plain text can't.
4. **It's filled in from the start:** the calendar's day and time, else the first dinner it can make, as `schedule-view.tsx` picks now. No "Set schedule" any more: a change saves as you make it, as Serves does.
5. **The bottom button follows the start time**, before you've started:
   - Starts later, not on your calendar: "Start now" (`secondary`) and "Add to calendar" (`primary`), side by side, the same width. Adding puts it there with this day and time, says "On your calendar. We'll remind you at 7:30 PM" in a toast (with the day when
     it isn't today), and the two become one. Signed out, it asks to sign in first, as on the recipe page.
   - Starts later, on your calendar: only "Start now", full width and `secondary`: nothing needs doing yet.
   - It's time, or nothing in it waits for later (every quick recipe): "Go to step 1" (`primary`), as now.
   - Cooking: "Back to step 5", "Back to timer", as now.
   "Start now" goes to step 1 and plans from now: the same time ready when its rests can stretch to it, else the nearest, and the caption says "Instead of 7:00 PM".
6. **It goes by whether it's on the calendar, not by where you came from.** Changing Ready or the start here moves it on the calendar, and moving it there changes it here.
7. Take out `schedule-view.tsx`, the `schedule` view in `cook.tsx` and what only they use (`HeadFade` without a scroll, `needsSchedule`).

Tests for each state of the button. Look at it on the simulator: both pickers open under their buttons, in a quick recipe, in one with a night, and in the middle of one.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24, to be measured on the owner's phone (`client_logs`, area `feed`): done when a quick row of ten has no stall over 25 ms. Then `swipe-watch.ts` goes.
