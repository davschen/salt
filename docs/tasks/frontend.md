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

- **Home's sound button only changes its icon** (owner, 2026-12-25 09:34: after watching one in full screen, turning the sound on at Home gives none). `CardMedia` sets `p.muted = true` when it makes its
  player and never hears about the setting (`useMuted('browsing')` stops at the icon), so by the code it has never worked, full screen or not. `use-clip` also gives a lent player back silent.
  - The card's player follows the setting, also when it comes back from the full screen. Turned on: you hear it at once, from where the video is. Coming back from the full screen changes nothing: Home is as you had it.
  - Only one card is ever heard: the one that shows most. The others play silent.
  - Home isn't told when it's not in front (`active` only asks what's scrolled into view), which nobody heard so far. With sound: silent under another tab, a page on top, an open recipe and cook mode.
  - A test that the player itself isn't muted after the tap; the one there only looks at the icon. Hear it on the simulator if that can be done, else the owner does.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
