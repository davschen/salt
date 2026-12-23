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

- **The clock by a step's seconds: smaller and filled** (owner, 2026-12-23). About 12, a solid disc with the hands cut out, drawn as a glyph
  like `CalendarGlyph` (lucide's own clock filled in is just a dot). Same colour as the seconds.
- **You can't feel a step's start snap to a cut** (owner, 2026-12-23, "at least in the split step view"). It does settle: 0.7 s after they let go
  (`client_logs` 246), with `select`, our faintest tick, when the finger has already left the phone.
  - **Want:** feel it while dragging, in Adjust and in Split. Close to a cut the bar sticks to it with a clear light tap (`tap`), stays while the
    finger moves a little, and comes free when it moves on. Let go on a cut and you're done: nothing moves afterwards.
  - So the cuts have to be known before the finger comes down. My guess: when the screen opens, take the rough ones for this stretch from the
    pictures we already have (`hardCuts` on the draft's `seen`) and make them exact in the background (`tighten`, about 0.2 s each). Let go
    before that's ready, or with no pictures (a posted recipe)? Today's way, with the same clear tap.
  - Two cuts very close together: only stick to one if there's room to drag between them. It must never feel stuck.

