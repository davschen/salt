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

- **The ⋯ sometimes drops down the page by dozens of points, on several screens** (owner, 2026-12-23). Not reproduced
  yet; found by reading the code.
  - **Most likely, do this first:** each native ⋯ is its own SwiftUI view, and iOS adds the screen's safe area inside
    it whenever it overlaps the status bar, a header or the keyboard. So the dots move down by up to 59 while the
    button's box stays put. Expo had this in its own `MenuView` and fixed it with `ignoreSafeArea="all"` on the `Host`
    (`@expo/ui` changelog, #46721). None of our `Host`s have it: add it to both in `menu.ios.tsx`, and to
    `native-icon-button.ios.tsx` and `segmented.ios.tsx`, which would do the same.
  - **Second, in the same change:** the ⋯ picture loads late (`useAssets`), so the button first draws its label as text
    and `matchContents` takes that size, then changes. We know the sizes (36, and 44 on the rail): give the `Host` that
    fixed size with `alignment="center"`, instead of `matchContents`, and never draw the label in the picture's place.
  - **Check it on iOS,** before and after: on Home, scroll until your own recipe's ⋯ slides under the status bar and
    back; in comments, with the keyboard up; Profile and the player. The menu must still open from the dots themselves.
  - If it still moves, log the `Host`'s place and its content's size when it happens, and tell the owner what you found.

- **Editing the recipe's title is buggy** (owner, 2026-12-23): caps must be how it looks, never what's stored.
  - Why: on iOS, `uppercase` on a `TextInput` rewrites the text itself. React Native hands the capitals back in
    `onChangeText`, so one keystroke turns the whole title into capitals, and the cursor jumps because the text no
    longer matches.
  - Fix: `assets/fonts/SaltDisplayCaps-Regular.ttf` is Instrument Serif with small letters drawn as capitals (same
    shapes, widths and spacing, checked in Chrome; made by `scripts/caps-font.py`). Load it with the other fonts, use
    it for the title field in `create/overview-screen.tsx`, and take `uppercase` off. Same for any other field in caps.
  - Text you can't edit keeps `uppercase` as it is. Add a rule that fails on `uppercase` on a `TextInput`.
  - Check on iOS: type in the middle of a title, delete, paste, accept an autocorrect, use an accent. The cursor stays
    put and what's saved has the case you typed.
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
