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

- **NOW, before anything else: tapping the ingredients crashes the app** (owner, 2026-12-25, 01:52, build d39b6a7, live since 1:50). `timing` in `ui/primitives/unroll.tsx` is a plain function, and since e39cb50 it's called inside `scheduleOnUI` in `go`. On the UI thread that throws ("Tried to
  synchronously call a Remote Function"), and the app ends. Seen in the file as Babel compiles it for iOS: `timing` has no worklet in it. The browser and Jest have one thread, so there it works.
  - The fix: `'worklet'` as the first line of `timing` (or work it out before `scheduleOnUI` and pass it in). Look through the rest of `go` and both reactions for any other plain function. The finished stretches in the timeline and the calendar's Anytime crash the same way until then.
  - Publish that by itself, straight away, don't wait for the simulator's numbers.
  - From now on: a change that adds or moves code to the UI thread is tapped on the simulator (a `try/` branch with `[skip eas]`) before it goes to his phone. This one was published while that run was still waiting in line.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
