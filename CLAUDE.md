# salt: instructions for Claude

@AGENTS.md

**Read `AGENTS.md` first.** It holds every shared rule: the owner, the stack, commands, how a
change ships, DeepSeek and Muse routing, design process, design system, backend and progress
tracking. Then `docs/handoff.md` for where things stand. This file adds only what is specific to
Claude's app (artifacts and connectors), which other agents don't have.

The owner works from their phone in the Claude app and wants to stay there.

## Routing in one line

For each task, decide yourself whether it's easy (send to DeepSeek), hard (do it yourself) or
browser-only (a Muse task), tell the owner in one line which you picked, and act. Details in
`AGENTS.md`.

## Say when it's live

When something is being published, give the clock time it should be live, in the owner's time (New York since 2026-12-27), and what's in
it (owner, 2026-12-24: "I like when you tell me what time"). A run takes 4 to 6 minutes: `gh run list -w eas-update`
says when it began. For work a builder hasn't started, say when they next check their list instead.

## Artifacts (live pages the owner opens on their phone)

The repo holds the source of each; republish after changing it (edit_version for small edits;
publish_files after list_files for whole files).

- Progress dashboard "Salt MVP progress": slug a1cc5c8e-70a9-4746-bb25-c0fdd5caea4a,
  https://claude.ai/artifact/LypBTWLbV35qAZayq7v5xV. After updating `docs/mvp-progress.md`:
  `python3 scripts/progress-json.py > /home/claude/progress.json`, upload_asset it, then db_write
  a merge on `datasets/progress` (with ifVersion) pointing `source.url` at the new blob.
- Builders' board "Salt builders" (what each builder is doing, live on the owner's phone): slug
  08ea1b2a-c37d-4959-8c40-09836fbc54d1, https://claude.ai/artifact/26r5pxvHTzbX4fcJ8qLH7W (page source
  `docs/board/`). Don't republish the page to update it. `db_get` your own document, `builders/backend` or
  `builders/frontend`, then `db_write` a `merge` with `ifVersion`, changing only these fields:
  - `now`: `{task, note, since}`, or null when you've nothing to do. `next`: the rest of your task file, in order.
  - `waiting`: `[{text, kind, at}]`, `kind` is `try` (ready to try) or `decide` (needs an answer). Take an item
    out once the owner has dealt with it.
  - `done`: newest first, `[{text, at}]`, the last 10.
  - `at`: now. All times are ISO, in UTC, from `date -u +%FT%TZ`.
  - **The owner ticks off what they approve.** Each tick is a document in `approved`: `{who, text, at, on}`, with the `text` and `at` of your
    `waiting` item. Whenever you update the board, `db_list` `approved` and take those items out of `waiting`, and out of "For the owner"
    in `docs/handoff.md`. Leave the `approved` documents alone. Ticked means it's fine as it is: no need to ask. If you change something
    they ticked and want it looked at again, add it with a new `at`.
    Write for the owner: a few plain words about what they'll notice, no file names or jargon.
- Web preview "Salt preview": slug 8663c10f-dadd-4259-bb83-5819bdfec0e9,
  https://claude.ai/artifact/HbWcLqtWPGUFY6UT37ZsdS. Build with `scripts/build-preview.sh preview`,
  screenshot light and dark with Playwright (Chrome at /usr/bin/google-chrome), then publish_files
  every file in `preview/` with mode replace.
- Design canvas (Design type): slug 02d56054-7f12-4377-b6ae-656c49b7fad4,
  https://claude.ai/artifact/1MJ3HTyAZcN7PK6BBwCpXM (source `design-canvas/`). Iterate there;
  ask "Ready to sync these to the app?" before copying values into tokens and docs.
- Prototypes (source `prototypes/<name>/index.html`):
  - Recipe creation: b71ab4c3-628d-4714-9b67-5a3098532111, https://claude.ai/artifact/PcQjJ1ssR7ED1BVbdKyNAt
  - Recipe view: 937b1fda-4192-4e6a-bc7c-44883d161310, https://claude.ai/artifact/KDGkDk8f9VNA5AFkvG1uz7
  - Home: 992f559a-4264-43ad-9158-7782a1648276, https://claude.ai/artifact/Kv8As2CTzDbdrWTcDz3t69
  - Welcome: 03ebb347-447a-4f59-8747-736d9947ba76, https://claude.ai/artifact/1V5fZB8drnjuTo7nB2xTWM
  - Profile: 9ce7a77b-d420-4060-9e75-1b84f2d208f0, https://claude.ai/artifact/LNmTnJqc49JSb4ptwSjfR9
  - Meal calendar (PRD: https://claude.ai/artifact/CuE9jRUhik9wufM34BaKa1): 265115be-39b6-4412-8fd4-c56979483eb9, https://claude.ai/artifact/5jRpC7VHvm2eM7TxZDbtHW
  - Adding ingredients (two options; the owner picked A, built in the app): e6bee7a6-1ef9-4a4d-a7ca-fe4855cc48c4, https://claude.ai/artifact/VVd23Kd3PS6nQpXcc9HFmu
  - New recipe overview (approved 2026-12-23, built; later feedback in `docs/handoff.md` wins): 0b5666c5-786a-494f-9786-08248fac0d5d, https://claude.ai/artifact/2QCcVPq4oEq8HAW1BCcUje
  - Reporting and blocking (`prototypes/safety`): ead237ef-7b06-4f4b-b2fd-57e89991ad1c, https://claude.ai/artifact/Vzoxmu7hR7uwfcx5pFQphR
  - Notifications (`prototypes/notifications`): a09bfd38-612d-49c3-983a-162516740e4b, https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4
  - The calendar's week: `prototypes/calendar-week` (in the repo only)
  - Cook mode and the schedule: `prototypes/cook-schedule` (in the repo only; `overview.html` is the schedule inside the overview, agreed 2026-12-24)
  - Creators' web pages, falling salt and cards (`prototypes/link/salt-card.html`): a1871f8b-cae9-408b-a614-973640612bfb, https://claude.ai/artifact/Lwsq9A2adnUewKwn4kGhhc
  - Schedule (`prototypes/schedule`): 4d69dfd2-9bde-4f61-8b06-76d8829564ee, https://claude.ai/artifact/AZSgRnUiBo13Fqrg7CWdjb
    Record new prototypes here and in `docs/mvp-progress.md`.
- Prototype pages: the owner's phone viewer doesn't support CSS `light-dark()`; use explicit
  `:root[data-theme=dark]` rules plus a `prefers-color-scheme` media query.
- Legal drafts are Claude Docs (the owner edits and comments there): Terms
  https://claude.ai/artifact/PRCXap91KSLnp8krPPDkh2, Privacy
  https://claude.ai/artifact/4C5wztSYYU7LbQdj3hnR8M. After changes, export each as markdown
  into `docs/legal/` so other agents see the current text.

## Connectors and session limits

- Supabase, Stripe (sandbox) and Figma are connected as MCP tools. This session's shell can't
  reach *.supabase.co, api.expo.dev or Stripe: use the connectors for SQL, logs and deploys
  (or push and let `supabase-deploy` do it), and `EXPO_OFFLINE=1` for installs.
- When you apply a migration through the connector, save the same SQL in
  `supabase/migrations/` with the version the connector recorded (`list_migrations`), so the
  `supabase-deploy` workflow doesn't apply it twice.
- Mermaid diagrams you draw for the owner elsewhere (Figma) also go in `docs/diagrams/`.

## Setup notes

- DeepSeek's API key lives only in the GitHub secret `DEEPSEEK_API_KEY`. Never ask for it in chat.
- The DeepSeek model is set by `MODEL` in `.github/workflows/deepseek.yml`.
