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

- **Never ask the creator how long to wait** (owner, 2026-12-23). Take out the question and its chips under a step's timer
  (`askWait`, "How long after each fold?"). A wait nobody gave simply isn't there: no timer, no "?" and no placeholder. The
  timer still shows when there's a time, and tapping it still changes it.

- **Play icon on step pictures:** keep it bare, with the same soft shadow the player's side icons have, so it shows on pale
  food (your question, 2026-12-23). Take the question off the owner's board.

- **A new video showed the thumbnails of another video saved as a draft** (owner, 2026-12-23). Two likely causes, fix both
  without looking further: the step pictures are cached on disk under the last 60 characters of their data
  (`overview-step.tsx`, `cut-strip.tsx`), which two pictures can share; and `usePictures` keeps its own by time only, so they
  can outlive the video they came from. Name a picture by its video and its time, don't keep these on disk, and start
  empty for each new video.


## 3. Reporting and blocking

- Apple requires both for apps where people post. Report a recipe, comment or person with a reason; block a
  person so you no longer see each other; and somewhere the owner can see reports and take a post down.
- **The owner approved the mock on 2026-12-23**, blocking a creator you pay cancels the subscription (no refund)
  included: https://claude.ai/artifact/Vzoxmu7hR7uwfcx5pFQphR (`prototypes/safety/`). Build it like that.
- **The data is in**, sample and real (backend, 2026-12-23), all from `@/data`: `useSendReport()`, `useReports()`,
  `useSettleReport()`; on `useMe` `owner`, `suspended`, `blocked`, `block({ id, name })` (throws when it fails, with
  nothing blocked) and `unblock(id)`. A recipe has `takenDown`, the reason, for its creator only. The sample starts with
  two things reported, and you're its owner.

## 4. Home past 60 recipes

- Home loads the newest 60 and stops. Load more as people scroll. The same for a creator's page and search.
  **The pages are in** (backend, 2026-12-23): `useFeed`, `useCreatorRecipes` and `useSearch` keep their `data` and add
  `fetchNextPage`, `hasNextPage` and `isFetchingNextPage`. They now load 20 at a time, so this comes first: until then
  Home stops at 20. Count a creator's recipes with `total` from `useCreatorRecipes`, not `recipes.length`.
