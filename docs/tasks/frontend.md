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

- **After the upload reaches 100%, the post looks like any other,** playing from the phone's own copy, while Mux still gets it ready (about
  a minute). No more gray box after publishing. The backend builder keeps it in `usePendingUploads` until it's ready (small fixes in
  `docs/tasks/backend.md`); the card is yours. If a video's links fail anywhere else, ask for them again once or twice instead of leaving
  the gray box.

## Next: hold the video, as on Instagram

**Wait for the planner first:** it's changing the player (`docs/claims.md`). Start once that line is gone, and fetch. The small fix above
can go ahead.

The owner, 2026-12-23. In the full-screen player: Home's feed, a recipe, and the preview of a new one. Not cook mode.

- **Hold anywhere: everything but the video fades away,** the back button, the shade at the bottom and the chapter bar included. Let go
  and it comes back.
- **Hold the middle: it freezes on that frame.** Let go and it plays on, or stays paused if it was paused.
- **Hold the left or right side: it plays at 2×** (`playbackRate`, pitch kept). The sides are the same fifths a tap uses for the chapter
  before and after. Let go: normal speed again, and paused again if it was. My guess: a small "2×" pill at the top while it lasts, in
  the look of the time pill on the step screen. It's the only thing that stays.
- Taps stay as they are: letting go after a hold is never also a tap, so it doesn't change chapter or pause.
- A hold starts after about 0.2 s without moving, with a light tap you can feel. A finger that moves before that is a swipe, as now. Once
  holding, moving the finger doesn't turn the page, go back or drag the preview.
- It works over the title and the step's words too. Buttons, the icons on the right and the chapter bar keep their own touches.
- At 2× the end of a free preview still brings up the paywall, and the step's words still change on time.
- **Done when** the owner has held the middle, both sides, and swiped right after.
