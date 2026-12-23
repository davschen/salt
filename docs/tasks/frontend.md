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

## Next: a start you move lands on the exact cut

From the owner, 2026-12-23: they try to be exact about where a step starts, but can't hit the frame a shot begins on. Salt can.

- **Want:** let go of a step's start near a shot change, and it settles on that exact frame, with a light tap you can feel. Near is about
  half a second. With no cut that close, it stays where you put it.
- Never fight the person: if they move it a little right after it settled, it stays exactly where they put it.
- The finding is there already: `tighten` with `withPictures`, as `exact-cuts.ts` uses after the split. That file is the backend
  builder's, but you may add an export to it. It runs on the phone, so it should feel instant; if it takes a moment, settle late rather
  than hold up the finger.
- **Done when** the owner drags a start roughly to a cut and it lands on it.

## 1. Notifications

- **The owner approved the mock on 2026-12-23:** https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4 (`prototypes/notifications/`). Build it like that: the
  bell on Home beside Search, the list, the switches, the question in the drawer after a follow, and Reply on comments.
- Never ask twice: `lib/notices.ts` already asks for cook timers.
- Waiting for the types and sample data (top of `docs/tasks/backend.md`). Don't ship the question before the server can send:
  it would promise something that doesn't happen.
