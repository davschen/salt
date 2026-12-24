# Claims: who is working on what right now

Before starting work, a lead agent adds one line here, commits only this file and pushes it
(to `main` and to the branch it works on). Whoever's line lands first owns that area; others
keep away from its paths until the line is gone. Remove your line, in its own commit, when you
finish or stop. A line older than 24 hours with no commits from its agent can be removed by
anyone, saying so in `docs/handoff.md`.

Pushes that change only this file don't publish to Expo or run checks.

| Agent | Area and paths | Branch | Started (Pacific) |
|---|---|---|---|
| Claude (backend) | Everything without a look: supabase/, scripts/split, src/data, src/lib/drafts.ts and steps.ts, and in src/features/create only the logic: draft-store.ts, split-for-me.ts, read-frames.ts, read-sound.ts, exact-cuts.ts, rework.ts, paste.ts, steady.ts, use-video-library.ts. Now: reading pictures faster and the splitter's score | feature/backend | 2026-12-23 08:10 |
| Claude (frontend) | Every screen and how it looks: src/features (except the backend's logic files in create), src/ui, src/app, e2e, prototypes, design-canvas. Now: `docs/tasks/frontend.md` | feature/backend | 2026-12-23 08:20 |
| Claude (planner) | The Peking duck's schedule and cook mode's square video, until about noon Chicago: src/lib/schedule.ts, cook-plan.ts, timing.ts, timers.ts, supabase/functions/_shared/timing.ts, src/features/cook (schedule-view, steps, overview, full-screen, video-size), create/step-timer.tsx, prototypes/schedule | feature/backend | 2026-12-24 06:45 |

Free for the frontend chat (the owner split the work, 2026-12-23): every screen, `src/ui`, `src/app`, `e2e`,
`prototypes` and `design-canvas`. Both work on `feature/backend`, so fetch and rebase before each push. Need something
from the other side? Add it to their task file (`docs/tasks/`) rather than changing their files.
