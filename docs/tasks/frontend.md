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

Nothing right now.

## Next: a mock of notifications (with the owner since 2026-12-23: https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4)

The last big screen the app is missing. Mock only: the owner approves it before anything is built.

- **Want:** people come back to Salt because something happened. `docs/information-architecture.md` ("Notifications") lists
  which ones. Show where they're found in the app, how each kind looks, what it opens, how you turn kinds off, and the
  moment Salt asks to send them (never at first launch; when it's clearly useful, like after following someone).
- Cook timers already ask for this permission: don't ask twice.
- One prototype, `prototypes/notifications/`, light and dark, published like the others. Where there's a real choice (a tab, a
  bell on Home, or in Profile), show your pick and say why in a line.
- **Done when** it's on the owner's board to approve.
