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
   with small pictures of the whole video), enlarged with a slight blur. Load it with the video. The backend builder opens it to everyone who
   may watch (small fixes there). Until it's there: the poster, blurred.
4. **Measure it on the owner's phone:** how long each jump waited, in `client_logs` (area `video`, "jumped", `ms`, and whether it was loaded).

Reduce Motion: no shimmer, just a lighter piece. **Done when** the owner has skipped four steps ahead right after opening a video, on wifi and on
their phone's own network.

