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

All on the new-recipe screen, from the owner's phone, 2026-12-23:

- **Preview and Publish go away while any text is being edited** (title, description, a step's words, an ingredient, adding
  one), and come back when it's done. No flicker going from one field to the next.
- **Editing an ingredient is too heavy.** No box: no rounded corners, no extra padding, nothing moves or grows when you tap
  it. The row's background only turns slightly darker than the page, and the ✓ is a secondary button. My guess: the tint
  runs the full width of the screen, behind the picture, like our dividers. It has to be lighter than `bg-secondary`, or
  the ✓ disappears into it. "Add ingredient" is the same field, so the same look.
- **The step's seconds:** "Step 3", then a tiny clock icon and "4 sec", in a lighter weight and a lighter colour than "Step 3".
  No dot between them. Keep the seconds readable (contrast), and "Check this cut" easy to spot.
- **The title's cursor sits lower than its letters.** The cursor spans the font's line, and `SaltDisplayCaps` keeps Instrument
  Serif's room for tails (descent 310 of 1000) that capitals don't use. In `scripts/caps-font.py`, set the descent to about 120
  (`hhea`, `OS/2` typo and win) and make the font again. The letters will sit about 8 px lower in the field, so take that off the
  space above. Check that Q and J aren't cut off on the last line.
- **The big title turns into the small one at the top gradually as you scroll** (owner, 2026-12-23). Today the bar pops in all at
  once (`past` in `overview-screen.tsx`). Tie it to the finger: stop halfway and it's halfway, scroll back and it undoes itself.
  My guess at how: as the big title reaches the top it shrinks a little and fades while sliding under the bar, and the bar's
  background, its line and the small title fade in over the same distance. They're two different fonts, so blend them rather than
  stretch one into the other. A title of two or three lines starts when its last line gets there. It has to stay smooth
  on the phone with a long list of steps, so run it off the scroll position natively, not by re-rendering the screen.
- **The small title at the top, once you've scrolled, sits lower than the ✕.** Centre them on one line (planner saw it in the
  owner's screenshot).

## 1. Taken down, in Reports

- The owner said yes on 2026-12-23: in Reports, a list of what they've taken down and who they've suspended, each with a way to
  bring it back. Waiting for `useTakenDown()` and `restore` (top of `docs/tasks/backend.md`).

## 2. Notifications

- **The owner approved the mock on 2026-12-23:** https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4 (`prototypes/notifications/`). Build it like that: the
  bell on Home beside Search, the list, the switches, the question in the drawer after a follow, and Reply on comments.
- Never ask twice: `lib/notices.ts` already asks for cook timers.
- Waiting for the types and sample data (top of `docs/tasks/backend.md`). Don't ship the question before the server can send:
  it would promise something that doesn't happen.
