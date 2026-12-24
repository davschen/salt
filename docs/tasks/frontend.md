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

- **The week on the calendar: calmer labels, a fade, and one weight for titles** (owner, 2026-12-24: "the in-calendar eyebrows should be sentence case and centered with divider lines on either side of them. When these scroll up and get hidden by the date
  label, add gradient mask so it's not sliced off. And the circled titles of recipes need to match the more bolded font in the get ahead bits"). Picture: `prototypes/calendar-week/index.html` (now, then calmer). In `calendar/calendar-screen.tsx` and
  `entry-card.tsx`:
  - "Get ahead", "Breakfast", "Lunch", "Dinner": as written, 13 in `font-label`, `text-muted`, in the middle of the column with a thin line on both sides, 8 from the word, out to the cards' edges. The rows keep their heights. The weekday over the date stays
    as it is.
  - Under the date, what scrolls fades out over 20 instead of being cut off, only once it's scrolled (nothing is faded at rest). The column's fill is see-through (`bg-secondary/40`), so the fade needs the colour it makes over the card, in both modes.
  - A recipe's title on its card is `label`, like "Start Peking duck", up to three lines (they fit in the 60 it has). In Anytime too, and in the flight of a title into its recipe (`RecipeTitle size`).

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
