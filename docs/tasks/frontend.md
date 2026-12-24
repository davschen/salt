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

- **Bug: the overview's ✕ closes all of cook mode.** The owner, 2026-12-24: "overview back button should be chevron back. Bug right now is that tapping its x dismisses cook mode." Opened from a step it has the back chevron
  (`chevron.left`, "Back to step 5" for a screen reader), which shrinks it into its button, as "Back to step 5" does. Only as cook mode's first page, with no step behind it, it keeps the ✕, which closes. Android's back the
  same. A test for both.

- **The overview bounces at its top, and a long pull down still closes it** (owner, 2026-12-24: "top of overview page doesn't bounce :(", then "you are cracked enough to figure out bounce and dismiss on drag down. i trust you"). Now at the top a
  pull is the drag that takes the page off, so there's no bounce (`bounces: !(can && top)` in `cook/from-button.tsx`). Make it one movement, driven by the list's own bounce, not by a second gesture beside it:
  - The list always bounces. Read its offset on the UI thread (`scroll` in `overview.tsx`, below 0 while it's pulled). A pull stretches the picture (`Stretchy`), as on the recipe page.
  - From 40 of offset the page also comes loose: `loose.scale` goes down with the offset, a little (0.92 at 100), and its corners round. Only the scale: the list already moves with your finger.
  - At 80 (about 160 of finger) one light haptic: let go now and it closes. Pull back above it and let go, and it only bounces back, with the scale.
  - Let go past 80 (`onEndDrag`): `flyHome` from where it is, as the chevron does. The bounce runs back under it, so the picture is its own size again by the time it's in the button.
  - Distance only, no speed: a quick flick at the top is a bounce. And only a pull that began at the top (`onBeginDrag`): scrolling up fast into the top only bounces.
  - A swipe right takes it off from anywhere, as it does now (`ways: 'right'` for the pan). As cook mode's first page, with no step behind it, it only bounces.
  - Android's lists don't bounce: keep today's drag there.
  40, 80 and 0.92 are guesses: tune them on the simulator so a normal pull never closes it, and film a short pull, a long one and a fast scroll to the top.
- **While a timer runs, the step you're on comes first, and what's next under it** (owner, 2026-12-24: "those next steps should be underneath the current step and description"). In `cook/steps.tsx`: "Step 5 of 9", its words and its
  ingredients, as on any step, then `Next` with its picture, and under that `Meanwhile` ("While you wait") when there's something to do. 24 above each. A step's words don't jump any more when the timer starts or ends. ("Next, on Sunday" comes
  from backend.)
- **Bug: the "you're here" dot is cut off by the screen's edge during an overnight rest** (the owner's screenshot, 2026-12-24). In `cook/timeline.tsx` the band has its 30 of padding itself, and the dot counts from the band's edge, not from its
  words: it lands 30 too far left. Its middle belongs over the rail, 7 in from the band's edge. Look at it on the simulator with a long rest running.
- **Comments: a line under "Replying to …"** (owner, 2026-12-24: "add subtle padded divider under replying to <>"). In `lib/comments-sheet.tsx`, under that row and over the field: `<Divider rows />` (subtle, 20 in from both sides), 8 under
  the row; the field keeps its 12. It comes and goes with the row.
- **One rule for sound and full screen on video** (owner, 2026-12-24: "mute rules look good to me. gotta apply same to expand button in cook mode too"). The rules are in `docs/design-system.md` section 10; apply them everywhere:
  - `IconButton variant="glass"` becomes the dark one (`glass-dark`, `on-glass-dark`, icon 16), so Home and the draft tile change by themselves. It's for every button on media now, so take the light one out if nothing else uses it.
  - Hand-drawn circles use it too: `lib/recipe-hero.tsx`, `create/new-video.tsx`, the little one on the parked video in `cook/steps.tsx` (28 now, 30 then). 40% `scrim` is too light over a white plate (2.3:1, `glass-dark` is 4.7:1).
  - Cook mode: sound and Full screen on the video, and sound and Leave full screen on the full screen, are ours and no longer Apple's (`steps.tsx`, `full-screen.tsx`). Lucide icons: `Maximize2`, `Minimize2`. Close at the top stays Apple's. The time
    at the bottom left gets the same fill and height, on one line with them.
  - Memory: one small store in `src/lib` with `browsing` (silent again when the app is closed: Home, the overview's intro, a new recipe) and `cooking` (kept on the phone). They replace the five `useState`s.
  - Pictures of all six places side by side, light and dark, before you push.

## Now: the Continue bar opens into cook mode

The rest of "what floats at the bottom is one stack" is done. Left: iOS's zoom from the bar (`ZOOMS` in `cook/continue-bar.tsx`), being tried on the simulator (`try/float`, results on `ci/float`).

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24, to be measured on the owner's phone (`client_logs`, area `feed`): done when a quick row of ten has no stall over 25 ms. Then `swipe-watch.ts` goes.
