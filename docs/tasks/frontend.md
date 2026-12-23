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

- **The play icon flashes in the middle of a playing video** when you tap to the chapter before or after, and when you hold the middle (owner,
  2026-12-23; the rest of holding "works great"). `PlayBadge` shows whenever `clip.playing` is false, and that goes false for a moment on every
  jump and on a hold's freeze. It should show only when someone paused: let `useClip` say `paused`, set by `pause` and `toggle` and cleared by
  `play`, never by the player's own ups and downs, and not by a hold or a scrub. Same badge in cook mode and on the step screen. Then
  `coming` after a jump (below) has its own sign.

- **The clock by a step's seconds: smaller and filled** (owner, 2026-12-23). About 12, a solid disc with the hands cut out, drawn as a glyph
  like `CalendarGlyph` (lucide's own clock filled in is just a dot). Same colour as the seconds.
- **You can't feel a step's start snap to a cut** (owner, 2026-12-23, "at least in the split step view"). It does settle: 0.7 s after they let go
  (`client_logs` 246), with `select`, our faintest tick, when the finger has already left the phone.
  - **Want:** feel it while dragging, in Adjust and in Split. Close to a cut the bar sticks to it with a clear light tap (`tap`), stays while the
    finger moves a little, and comes free when it moves on. Let go on a cut and you're done: nothing moves afterwards.
  - So the cuts have to be known before the finger comes down. My guess: when the screen opens, take the rough ones for this stretch from the
    pictures we already have (`hardCuts` on the draft's `seen`) and make them exact in the background (`tighten`, about 0.2 s each). Let go
    before that's ready, or with no pictures (a posted recipe)? Today's way, with the same clear tap.
  - Two cuts very close together: only stick to one if there's room to drag between them. It must never feel stuck.
- **A video can be 10 minutes at most** (owner, 2026-12-23). Picking a longer one says so at once, before anything is read or uploaded, and
  stays in the gallery: "Videos can be up to 10 minutes. Trim it in Photos, then pick it again." A few seconds over is fine (10:05).
  The number is in `supabase/functions/_shared/longest.ts` (`tooLong(seconds)`), as for the server. Drafts and posted recipes that are longer already keep working.
- **Light mode's brown becomes dark mode's background colour** (owner, 2026-12-23). In light: `--color-action: #1a1613`, `--color-action-subtle: #26221e`,
  `--color-action-strong: #4a4641` (dark's `background`, `-subtle` and `-strong`; measured against the fill they're 1.14 and 1.92, as our borders should be).
  Dark mode stays as it is. The table in `docs/design-system.md` ("espresso in light") and `design-canvas/Main.dc.html` go with it. The app icon, the
  splash screen and the logo keep the brown. Look at the calendar, where `action-strong` marks a day's own recipes next to the gold ones.

## Next: skipping ahead without a wait

The owner, 2026-12-23: jumping a few steps ahead makes the video load. Their idea: a still of that step, a shimmer on its piece of the bar, and
a small faint spinner. Full-screen player first (feed, recipe, preview).

1. **Make the wait rare.** Once someone has stayed on a video for about 2 seconds, load the rest of it: `player.bufferOptions = {
   preferredForwardBufferDuration: <what's left> }`. The videos are about a minute, and jumping inside what's loaded is instant. Not for videos
   swiped past, nor past the end of a free preview. The next video keeps loading only its start, as now.
2. **When it still has to load** (the player says `loading` after a jump), so nobody wonders:
   - **At once:** the new step's words and its piece of the bar, as now, and a still of the moment it jumps to over the video. It fades into the
     video when that draws. No black, no frame of the step before.
   - **After about 0.3 s:** that piece of the bar shimmers. **After about 0.6 s:** the system's spinner, small and faint, in the middle, in and out
     in about 150 ms. A quick load shows neither, so nothing flickers.
   - Jumping again before it's there goes straight to the newest.
3. **The still:** Mux gives a short video only ten single stills, and cook mode's Overview uses those, so take it from the storyboard (one image
   with small pictures of the whole video), enlarged with a slight blur. Load it with the video. `useStoryboard(id)` in `@/data` has it for everyone who
   may watch it all (`url`, `tile_width`, `tile_height`, and `tiles` with `start`, `x`, `y`), null for a locked one. Until it's there: the poster, blurred.
4. **Measure it on the owner's phone:** how long each jump waited, in `client_logs` (area `video`, "jumped", `ms`, and whether it was loaded).

Reduce Motion: no shimmer, just a lighter piece. **Done when** the owner has skipped four steps ahead right after opening a video, on wifi and on
their phone's own network.


## Then: one way in and out of a video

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
