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

- **Never show the brown stand-in** (`SampleMedia`, the brown background with a cream circle; `SamplePhoto` too), anywhere
  (owner, 2026-12-23). Wherever a picture or video hasn't loaded, or there is none: a plain gray box (`secondary`
  fill) with an image icon in the middle (`text-subtle`), and the picture fades in over it. Step thumbnails first, then
  Home, the player, cook mode, search, profile, drafts, calendar, subscribe and the camera roll.
  - Over full-screen video use the always-dark tokens (`OnVideo`), so it doesn't flash light before the video starts.
  - Sample data shows it as well. Then delete the stand-ins and their colour tokens.
- **The play icon on the step thumbnails (new-recipe screen):** the solid, filled triangle, with no circle behind it. Same corner. Look at
  it on a pale picture (rice, flour): if it gets lost, tell the owner rather than adding something behind it.

## 3. Reporting and blocking

- Apple requires both for apps where people post. Report a recipe, comment or person with a reason; block a
  person so you no longer see each other; and somewhere the owner can see reports and take a post down.
- **The owner approved the mock on 2026-12-23**, blocking a creator you pay cancels the subscription (no refund)
  included: https://claude.ai/artifact/Vzoxmu7hR7uwfcx5pFQphR (`prototypes/safety/`). Build it like that.
- Waiting for the types and sample data (top of `docs/tasks/backend.md`).

## 4. Home past 60 recipes

- Home loads the newest 60 and stops. Load more as people scroll. The same for a creator's page and search.
  The pages come from the backend builder (their Task 8).
