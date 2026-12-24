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

- **Bug: the time picker in the overview is cut off, and opens beside its button** (the owner's screenshot, 1:21 PM on 2026-12-24, mid-cook): the wheels are wider than the 220 they get (`SIZE` in `cook/time-button.ios.tsx`), so AM/PM is cut in half;
  it covers "Ready" and the day, with a beak pointing right; and the button says 3:23 PM where the wheels say 3:15. So:
  - It opens under its button, 8 below, its right edge on the button's (left edge for "Start at"), inside the screen; over it only when there's no room below. No beak. The wheels get the width they need (about 280 by 216, measure it), nothing cut at
    any text size.
  - What's ready mid-cook is said to the quarter hour, the next one: 3:30 PM, on the button and in the wheels alike.
- **Flatten the glass** (owner: "can we 'flatten' the glass?"). My reading, picture `prototypes/cook-schedule/overview.html?s=flat`: the day, the time and the start are flat like − and + in the row above (`secondary`, its subtle border, 36 high), and what
  opens is a flat panel in the same fill, with the soft shadow of a layer. It should still move like glass: it grows out of its button and goes back into it on a soft spring, and a tap outside closes it. `Popover` can't do the last three (its beak, its place, its
  look), so leave it: a panel of our own over the page, with Apple's calendar or wheels in it as now. Glass tinted with `secondary` in a `GlassEffectContainer` is fine if it looks just as flat. The button stays where it is and says each new time as you turn.
- **The ingredients open and close with a movement** (owner: "the ingredient expansion should be animated"): the list unrolls from under its row as its height grows, about 300 ms, eased out, the rows fading in with it; what's under it slides along; the
  chevron turns over. Closing is the same backwards, a bit quicker. Tapped halfway it turns round. Reduce Motion: it only fades. The same wherever a list opens in place like this.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
