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

- **Cook mode: a line and a little more room between the parts of a step** (owner, 2026-12-24, drawn on his screen: "I want lines and slightly more gaps here"). Picture: `prototypes/cook-schedule/lines.html`. In `cook/steps.tsx` and `cook/talk.tsx`: a `Divider` (its usual
  `strong`, so it reads as more than the `subtle` ones between ingredients) over Ingredients, over Comments, over Next and over "While you wait". As wide as the words and the video, not the screen. 20 between what's above and the line, 16 from the line to the words under
  it: seen, so 12 after an ingredient, whose row has its own room, instead of today's 14 to 24. No line above the step's own words, and none after the last part. The same with a video on top and with a timer; the line comes and goes with its part. Nothing else changes.
- **The timer's Pause: filled, and nothing behind it** (owner, 2026-12-24: "I'd like that pause icon to be filled, not outlined, and no dark background"). Same picture. In `WaitPanel` (`cook/steps.tsx`): only the icon, `filled`, 28, in the card's own ink (`useTimerColors`,
  so it stays readable as the card turns orange), 44 to tap. Its bars end 16 from the card's right and on the small video's bottom edge. Play, when it's paused, the same. It dims a little while pressed, as it has no fill of its own to change. The design system's 10b says
  "an icon-only Pause (44)": add "filled, no background".
- **When a timer is done, its view says so, and nothing else does** (owner, 2026-12-24: the red banner "looks bad"; of the options "I like A", the timer that stays; "when the timer's done, you should go to the timer view even if I'm watching the video, with no option to
  see the video again unless I mark finished and go back a step"; and of the colours the deep olive, "but make the ring slightly less white"). Picture: `prototypes/cook-schedule/timer-done.html`. After the two above.
  - **The view** (`WaitPanel`): the card in a new token `timer-done` (#474B22), words in `on-timer-light`: the wait's verb in `label` ("Simmer"), "Done" in `display`, and since when in `caption` ("12 sec ago", "3 min ago", "2 h ago"). The ring is full, 8 thick, the
    same cream at 78%. Under the time, inside the ring: "+1 min", 36 high, ink at 28% behind it, 44 to tap; it sets the timer going again, with its small video. No small video here, and no Pause.
  - **Getting there:** in its last minute it warms to `timer-due` as now. At zero the card turns olive (300 ms) while the ring fills once round (600 ms); with Reduce Motion only the colour. A screen reader hears "Simmer, done".
  - **It takes you there** from wherever you are in cook mode: the big video, the full screen (which closes), the Overview (which goes back into its button), and from another step (planner's guess). It waits while a finger is on the screen, and while a sheet, a picker or a
    question is open, until that closes; the alarm rings meanwhile. The big button takes no taps for the first half second, so nobody finishes a step they weren't looking at.
  - **The big button** is that step's own: "Finish step 3", or its next round ("Fold 3 of 4"), which starts it, with the video back. Also when your place is another step: not "Back to step 5" then. Finishing it takes you to the next timer that's done, else back to your
    place. After that the step is an ordinary one again: go back to it and there's its video.
  - **The arrows still look around.** On another step it's a pill over the step bar, olive, its ring full with a check, "Simmer Done"; a tap goes back. It doesn't pull you back by itself a second time.
  - **The alarm stops** with the first tap anywhere in cook mode, as with the banner now.
  - **Red goes:** `timer-over` gives way to `timer-done` in `timerColors`, so pills, the Timers sheet, the Overview and the bar on Home are olive at zero as well. `DoneBanner` goes, for this step and for others. Design system: 10b and the registry.
  - **Its words outside this view** (the notification, the bar on Home): never the ingredient ("Sauce's done") when it's the simmering that is. Where `doneLine` has nothing better to say ("Time to fold", "Time for step 4"), it says "Done simmering", from the verb, and "Time's up" where there is
    none. It's in `src/lib/timers.ts`; tell backend if their words use it too.
  Tests: at zero from the video, the full screen, the Overview, another step and while typing a comment; two at once; +1 min; a round and the last round; finished, then back a step; gone with the arrows and back by the pill. `[shots]` if there's a build.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
