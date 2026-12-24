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

- **One rule for sound and full screen on video** (owner, 2026-12-24: "mute rules look good to me. gotta apply same to expand button in cook mode too"). The rules are in `docs/design-system.md` section 10; apply them everywhere:
  - `IconButton variant="glass"` becomes the dark one (`glass-dark`, `on-glass-dark`, icon 16), so Home and the draft tile change by themselves. It's for every button on media now, so take the light one out if nothing else uses it.
  - Hand-drawn circles use it too: `lib/recipe-hero.tsx`, `create/new-video.tsx`, the little one on the parked video in `cook/steps.tsx` (28 now, 30 then). 40% `scrim` is too light over a white plate (2.3:1, `glass-dark` is 4.7:1).
  - Cook mode: sound and Full screen on the video, and sound and Leave full screen on the full screen, are ours and no longer Apple's (`steps.tsx`, `full-screen.tsx`). Lucide icons: `Maximize2`, `Minimize2`. Close at the top stays Apple's. The time
    at the bottom left gets the same fill and height, on one line with them.
  - Memory: one small store in `src/lib` with `browsing` (silent again when the app is closed: Home, the overview's intro, a new recipe) and `cooking` (kept on the phone). They replace the five `useState`s.
  - Pictures of all six places side by side, light and dark, before you push.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24, to be measured on the owner's phone (`client_logs`, area `feed`): done when a quick row of ten has no stall over 25 ms. Then `swipe-watch.ts` goes.
