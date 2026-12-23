# Frontend builder: tasks

Every screen and how it looks and feels. Do them in order, one at a time. How two builders share one branch
is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`: add your own line there
first. Take a task out when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/frontend` on the owner's board first (`CLAUDE.md`).

For the new-recipe screen, what the owner said since (`docs/handoff.md`, session log) wins over
`prototypes/recipe-overview/`.


(From the backend, 2026-12-23) After `checkPayouts()`, `useMe` has `payoutsMissing`: what Stripe still needs, in plain words
("a bank account", "your SSN"), for "Not finished yet" when Stripe's sign-up closes. Not ready and nothing missing: Stripe is still
checking, usually for a minute.

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **The timer sheet asks only for what its button says** (owner, 2026-12-23: "I tap a label that only exposes fold, rest 30 min, 3 times, and there are 6
  fields. Remove the ones I don't see in the button, and be more semantic"). `step-timer.tsx`, `describeTiming`:
  - **The same things, words and order as the button.** "Fold, rest 30 min, 3 times" → **Action** Fold, **Rest** 30 min, **Repeat** − 3 times +. "Bake, then wait
    25 min" → **Action** Bake, **Wait** 25 min. A last wait that's in the button ("…, then 1 h") → **Then wait** 1 h, as the last row. Nothing else: the
    timer's name, the work each time and an empty last wait go.
  - **What it no longer asks for keeps its value** (cook mode and the time plan use it). One catch: a last wait that's the same as the others isn't in
    the button either, so it follows when Rest changes; one of 0 stays 0.
  - "No timer for this step" becomes **Remove timer**.
  - **Lines:** `strong` and edge to edge only under the title and above the buttons; between rows `subtle`, 20 in from both sides. That's now the rule for every
    sheet with rows (`docs/design-system.md`, "Dividers"): Edit profile and cook mode's Timers too.
  - Seen in the owner's screenshot: what you type sits lower than its label, and the cursor sticks out above it (the same thing they pointed out in the
    new recipe's fields): one baseline, for the placeholder too. And the last button touches the keyboard: 16 between them.
- **Settings rows end in two columns** (owner, 2026-12-23, on Earnings): the values share one right edge, and the icons after them line up. On their phone the values end
  at 347 ($9), 382 ($72) and 353 (None), and the ⌃⌄ sits 7 left of the ›. So in `SettingsRow`: a 20-wide column for the icon, its right edge at the margin,
  the icon centred in it; the value ends 8 before it. A row without one (Yearly price) leaves the column empty; the owner knows and is fine with that.
  - The ⌃⌄ is the system's own label, with its own margins, size and colour. The menu it opens stays iPhone's, but draw what you see closed ourselves
    (value and icon, as in the other rows, `subtle`), here and at Shopping for on the calendar.
  - It's the same row on Profile: check it there too. A switch or a ✓ at the end keeps its place at the margin.

## Next: one way in and out of a video

The owner, 2026-12-23: opening a recipe, from any page, should always feel like the preview opening from the new recipe's own video, and closing it
like closing the preview. Today Home uses iOS's zoom (`Link.AppleZoom`), and a creator's page, Profile, Search, the calendar and notifications
just push a page from the side.

**Want, from every picture that opens a recipe:**
- Tap, and that picture itself grows to the full screen, over the page it's on (and its tab bar), in the preview's time and curve. Words and buttons
  come in near the end. On Home the video goes on playing from the same moment; elsewhere the poster grows and turns into the video.
- Dragged right it comes loose, exactly as in the preview: rounded, smaller with the distance, the page you came from in plain sight behind it, and it
  flies back into its picture. A small slow drag goes nowhere. ‹ and Android's back shrink it home.
- Swiped on to another video first? As in Photos, it goes home to the video you're looking at: Home quietly scrolls to that card while it's covered.
  When it isn't on that page: it shrinks a little and fades.
- Where there's no picture (a link, a push notification): a plain fade.

**Can't change:** the feed (up and down follow the finger, from any video; down closes only on the very first), left for the creator, the hold, dragging the
bar, comments and subscribe on top, the free preview's end, one video playing at a time.

**One piece, not two that look alike:** the preview and this share the same code and numbers (`src/lib/preview.ts`, `NewVideo`, the drag in `preview-screen.tsx`),
so changing one changes both. Never animate a native video's width or height (it closed the app, 2026-12-23): full size, scaled, in a frame that crops.

**Traps I found:**
- The preview works because it's a see-through screen (`transparentModal`) over the page that draws the video. Here a swipe to the left opens the creator,
  and expo-router shows any page opened from a modal as a modal too, or, as a `card`, *behind* it (`NativeStackView.native.js`, `card-above-modal`). Settle
  that before anything else. Another way in: a layer at the root, over the stack, that holds the video while it moves, with the player an ordinary page
  that comes and goes without an animation.
- With iOS's zoom gone, `CloseFromEdgeOnly` and `zoom-close.test.tsx` have nothing left to do: take them out. Keep the feed-order tests.

**Home first, on the owner's phone.** Then a creator's page, Profile, Search, the calendar and notifications, all at once. Reduce Motion: a fade.
**Done when** the owner opens and closes one from each and can't tell it from the preview.

## Then: iPhone's or salt's, the same everywhere

The owner chose the rule on 2026-12-23: iPhone's parts move you around and interrupt you, salt's are the content. The table is in
`docs/design-system.md`, "iPhone's or salt's". Go through every screen and bring it in line; nothing else about them changes.

What I found that breaks it:
- **Close and back:** sign in (small `secondary` circle), new recipe (`close-draft.tsx`, our own dark or glass disc), camera roll (a bare arrow; it still points
  right, since that page is left of Home). All become the round glass `NativeIconButton`, top left (the camera roll's stays right), in one place and size.
  - The new recipe's was made ours because iOS put a light glass under a light ✕ over the video; `dark` fixes that, as in cook mode. It still turns from ✕
    into ‹ in the same spot as the preview opens, and stays readable where the page scrolls up under it.
- **Other header buttons:** a creator's ⋯, the notifications' settings: the same glass (`barItem` turns the system's off now).
- **"Tap again" (`ConfirmButton`) goes away:**
  - Alert: delete account, cancel subscription (say until when they keep it), sign out (getting back in takes a code by email).
  - At once, with Undo: remove a step's timer, start over, stop cooking (Undo brings the step and running timers back; if that turns out to be a lot,
    an alert).
- **The calendar's long press** is an action sheet: use `Menu`. Remove happens at once, with Undo.
- **"Couldn't delete" and "Couldn't upload your picture"** are alerts: make them toasts, as elsewhere.

One helper in `@/ui` asks the question (it's needed in eight places or so), and lint keeps `Alert`, `ActionSheetIOS` and `Switch` from React Native out of `src/features`,
so it stays this way. **Done when** every screen matches the table in light and dark, and the owner has seen close, delete and Undo on their phone.
