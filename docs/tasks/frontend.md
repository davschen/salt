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

## 1. Taken down, in Reports

- The owner said yes on 2026-12-23: in Reports, a list of what they've taken down and who they've suspended, each with a way to
  bring it back. Waiting for `useTakenDown()` and `restore` (top of `docs/tasks/backend.md`).

## 2. Notifications

- **The owner approved the mock on 2026-12-23:** https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4 (`prototypes/notifications/`). Build it like that: the
  bell on Home beside Search, the list, the switches, the question in the drawer after a follow, and Reply on comments.
- Never ask twice: `lib/notices.ts` already asks for cook timers.
- Waiting for the types and sample data (top of `docs/tasks/backend.md`). Don't ship the question before the server can send:
  it would promise something that doesn't happen.
