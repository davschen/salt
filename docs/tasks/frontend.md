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

Nothing else yet.
- **Opening a step's words in the player isn't smooth** (owner, 2026-12-23, with a recording: "I love the look of AI text revealing itself. Should be like
  that"). Frame by frame: "fla…" turns into "flaky" at once, everything above slides up for 0.3 s over an empty line, and only then does the third
  line pop in, whole. Closing, the third line and the "…" switch at once, then it all slides down over the gap.
  - **Want, opening:** the "…" fades out and the rest writes itself in from there, word by word: each word fades in out of a slight blur (about 200 ms),
    the next starting about 25 ms later, the whole thing never over 0.6 s. What's above glides up at the same time, just ahead of the words, so there's
    never an empty line. **Closing:** the extra words fade out together, quickly (about 120 ms), as it glides down, and the "…" fades in.
  - The words you were already reading never move or redraw. So always lay out the whole text and only open and close its box; two lines end at a whole
    word ("and…", not "fla…").
  - On the UI thread, as `Swap` is now, and as smooth over a playing video. `LayoutAnimation` can't do this: React Native only draws the third line at the end.
  - A tap halfway turns it round from where it is. When the step changes while it's open, the new one comes in by `Swap`, whole. Reduce Motion: a plain fade.
    VoiceOver reads it as one text, not word by word.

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
