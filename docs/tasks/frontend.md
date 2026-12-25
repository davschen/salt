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

- **Search is empty before you type** (owner, 2026-12-25). Only Maria's kitchen has recipes besides his own, he follows her, and the list leaves out who you follow. All that's left is a line that
  tries "onigiri" and "Priya", which find no recipe any more.
  - The list keeps everyone with something to watch: who you don't follow yet first, then who you do, with "Following" on the button as now. The heading is "Creators". So it's only empty
    when nobody else has posted. `useCreatorsToFollow` in `src/data/hooks.ts` leaves them out now: yours to change for this one, tell backend in `docs/claims.md`. A follow still doesn't move a row while you look.
  - The "Try ..." line goes: the field already says "Recipes, ingredients, creators".
  - Test: someone who follows everybody still sees the list.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
