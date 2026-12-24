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

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
