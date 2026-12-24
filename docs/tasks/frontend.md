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

- **Bug: cook mode shrinks into the bar on Home with square corners, then snaps round** (owner, 2026-12-24: "growing looks great. Shrinking yields a corner radius bug where corner radius stays 0 until it's completely shrunk, then snaps to
  the home bar's CR"). Very likely why: iOS takes the corners from the bar's own layer, and React Native gives a view with a visible border that doesn't clip a layer radius of 0, drawing the round border itself (`useCoreAnimationBorderRendering` in
  `RCTViewComponentView.mm`). So: no border on the bar itself (the `Pressable` in `cook/continue-bar.tsx`, what `Link.AppleZoom` holds), only its radius, fill and shadow; the border goes on a `View` laid over it (`absolute inset-0 rounded-lg border`,
  no touches). It must look the same at rest, in both themes and in the timer's colours. Any other thing iOS zooms from needs the same: say so where `AppleZoom` is used. Don't wait for a Mac: publish, the owner looks. If it's still square
  then, iOS isn't reading the layer (Expo's closed pull request 51977 blames `cornerConfiguration`, which can't be set from Expo Go): use our own flight, as the Overview does out of its button.
- **The countdown and the "you're here" dot are one thing** (owner, 2026-12-24: "missed opportunity to make the countdown and dot the same thing"). Picture: `prototypes/cook-schedule/overview.html?s=dot`. In `cook/timeline.tsx`:
  - While a timer runs where you are, its ring stands on the rail around the dot, in place of the dot's glow: the ring 24 across and 2.5 thick, the dot 10 in it. `background` behind them, so the rail doesn't run through.
  - The words move left into the column of the names: "Rest, 16:20 left", without a ring of their own. The same in an overnight rest, in a stretch with a timer, and inside what's done several times.
  - A timer that runs somewhere you're not (you went on meanwhile) has its ring on the rail too, without the dot: the dot is always you, the ring is always a timer. When it's over, the ring is empty, as now.
  - No timer: the dot with its glow, as now. One label for a screen reader: "You're here. Rest, 16 minutes left".
- **One rule for sound and full screen on video** (owner, 2026-12-24: "mute rules look good to me. gotta apply same to expand button in cook mode too"). The rules are in `docs/design-system.md` section 10; apply them everywhere:
  - `IconButton variant="glass"` becomes the dark one (`glass-dark`, `on-glass-dark`, icon 16), so Home and the draft tile change by themselves. It's for every button on media now, so take the light one out if nothing else uses it.
  - Hand-drawn circles use it too: `lib/recipe-hero.tsx`, `create/new-video.tsx`, the little one on the parked video in `cook/steps.tsx` (28 now, 30 then). 40% `scrim` is too light over a white plate (2.3:1, `glass-dark` is 4.7:1).
  - Cook mode: sound and Full screen on the video, and sound and Leave full screen on the full screen, are ours and no longer Apple's (`steps.tsx`, `full-screen.tsx`). Lucide icons: `Maximize2`, `Minimize2`. Close at the top stays Apple's. The time
    at the bottom left gets the same fill and height, on one line with them.
  - Memory: one small store in `src/lib` with `browsing` (silent again when the app is closed: Home, the overview's intro, a new recipe) and `cooking` (kept on the phone). They replace the five `useState`s.
  - Pictures of all six places side by side, light and dark, before you push.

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
