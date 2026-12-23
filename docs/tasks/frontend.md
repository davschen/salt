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

- **The ⋯ drops down the page by dozens of points** (owner, 2026-12-23). When a new screen opens or a screen redraws,
  **every ⋯ on it drops at once.** Not reproduced yet; found by reading the code.
  - **Most likely, do this first:** each native ⋯ is its own SwiftUI view, attached to the screen's view controller
    again every time it joins the window (`didMoveToWindow` in expo-modules-core's `SwiftUIHostingView.swift`). iOS then
    hands it the screen's safe area, and SwiftUI puts that inside the button: the dots move down by the height of the
    status bar (up to 59), or more with a header, while the button's box stays put. All of them get it at the same
    moment, which is what the owner sees. Expo's own `MenuView` sets `ignoreSafeArea="all"` on its `Host` for this
    (`@expo/ui` changelog, #46721). None of ours do: add it to both in `menu.ios.tsx`, and to `native-icon-button.ios.tsx`
    and `segmented.ios.tsx`, which would do the same. If one of those was placed to make up for it, fix its place too.
  - **Second, in the same change:** the ⋯ picture loads late on every mount (`useAssets`), so each button first draws
    its label as text and `matchContents` takes that size, then changes. We know the sizes (36, and 44 on the rail):
    give the `Host` that fixed size with `alignment="center"` instead of `matchContents`, load the picture once for the
    app, and never draw the label in its place.
  - **Check it on iOS,** before and after, on a screen with several ⋯ (the new-recipe overview): open it, go to another
    screen and back, switch tabs and back, change a step so it redraws, bring up the keyboard. Then Home, comments,
    Profile and the player. The menu must still open from the dots themselves.
  - If they still move, log each `Host`'s place, its content's size and its safe area when it happens, and tell the
    owner what you found.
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

## 2. Drag the chapter bar to scrub

The owner, 2026-12-23: dragging on the chapter bar scrubs the video, everywhere the bar shows. Today a tap on it jumps in
the player, and in cook mode and the step screen it does nothing. One behaviour, in `ChapterBar` or right around it, for
all three. Not in the timer's small video, which has no bar.

- **While dragging:** the video pauses and follows the finger, the bar gets a little thicker, and the time shows above the
  finger, with the step's name in the player. A light tick when it crosses into another step. On release it plays on if it
  was playing, from the exact spot.
- **Player:** the drag goes over the whole video. Tap to jump stays.
  - Someone without a subscription only has the preview: dragging past its end does what reaching the end does.
- **Cook mode and the step screen loop one step, so the drag stays inside that step** and never changes step, marks
  anything done or touches a timer. That step's piece can be tiny, so on touch it stretches over the whole bar, and goes
  back on release (at once with reduced motion). Dragging back and forth over 8 seconds then has the full width to use.
- **Easy to hit:** at least 44 points tall to the finger, without covering the buttons near it.
- **It wins over the other swipes** when it starts on the bar: up and down to the next video, left to the creator, right to
  go back. A swipe that starts anywhere else works as now.
- **Smooth:** don't queue up seeks; go to the latest place once the last one is done, roughly while dragging and exactly
  on release. If a streamed video can't keep up on the owner's phone, show the nearest still (`getStills`) while dragging.
- **VoiceOver:** the bar is adjustable; swiping up or down moves by a step in the player and by 2 seconds inside a step.
- Try it on a phone with a long step, a very short one, and a recipe with 10 steps.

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
