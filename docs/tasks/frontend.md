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

- **Cook mode: the time, the sound and full screen go to the top of the video** (owner, 2026-12-24: "let's pull this up to the top (preview and fullscreen)"). At the bottom they sit on the words that creators put in their videos.
  - On the card: 12 from the top and the sides, the time left, sound and full screen right, as they are now. The step bar stays at the bottom, alone.
  - On the full screen: sound and "Leave full screen" top right, under the clock (`insets.top + 8`), 20 from the side.
  - They swap with what's at the top now: other steps' timers and the banner when one rings go to the bottom, 12 above the step bar, and at the bottom of the full screen. So nothing lies over anything, also with two timers and large text.
  - Only cook mode; the rule is in `docs/design-system.md` section 10.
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

## First: the overview is the schedule, what's left

Built 2026-12-24 (`cook/use-ready.ts`, `cook/time-button.ios.tsx`). When backend's "a schedule is a calendar entry" is in: `useReady` goes over to their hook, and `Cooking`'s `readyAt`, `begins` and `reminders` with it. The owner looks at
the pickers on their phone: do they open out of the glass, and dark? If they only fade: `GlassEffectContainer` with one `glassEffectId`.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
