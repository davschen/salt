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

- **The real page shows behind the keyboard as it's dragged down** (owner's screenshot, 2026-12-23). On the new-recipe screen, pulling
  the keyboard down leaves an empty strip above it, with the ingredients cut off, until it's fully gone. Cause:
  `KeyboardAvoidingView` shortens the list by the keyboard's full height and only gives it back at the end, while
  `keyboardDismissMode="interactive"` moves the keyboard with the finger. My guess: once the steps show, let the list keep its full
  height and run behind the keyboard, with room at its end instead (`automaticallyAdjustKeyboardInsets`). Preview and Publish are hidden
  while typing, so nothing has to sit on the keyboard there.
  - Still true after: the field you're typing in is never covered (`onReveal` does its part), and nothing jumps when the keyboard goes.
  - Before that, while you paste a recipe, Continue does sit on the keyboard: it should follow it down, with no gap either.

## Next: the video at the top opens into the preview

New-recipe screen, the owner, 2026-12-23. Do it right after the small fixes; the title-into-header one shares its scrolling.

**Want:** the video at the top and the preview feel like one thing. You pull the video down and it becomes the preview.

- **It stays at the top of the phone.** However hard you flick back up from the steps, no gap ever opens above the video. That flick
  just stops there: it never opens the preview.
- **Pull down to open.** Only when the list was already resting at the top as the finger came down. The video grows under the finger
  from where it is to the full screen, pushing the title and steps down, and is the preview when it gets there. Let go early and it
  goes back.
- **A tap on the video opens it the same way,** by itself. A tap was sound on and off until now, so the sound icon becomes its own
  button (44 pt to touch). With the keyboard up, a tap only puts the keyboard away.
- **It never stops playing:** same moment, no black, no jump, both ways. Leaving the preview (its swipe down, or back) shrinks it
  into the top again.
- **The Preview button at the bottom stays as it is,** sliding in from the right.
- While Preview is still off ("Almost done"), a tap or a pull says the same and goes back.
- **The whole video plays at the top, not only the intro.** The code reads as if it does already (`useClip` with `loop`, no range), but
  the owner sees only the intro. Look for what starts it over: coming back from a step, the upload ending, the glide to the top.

What to watch for:
- **Never animate a native video's width or height:** it closed the app on the owner's iPhone. `NewVideo` only scales, for that reason.
- The preview loads its own player today. `borrow` in `useClip` hands over a playing one, as from Home into the player.
- iOS's own zoom (`Link.AppleZoom`, on Home's cards) can't follow a pull. My guess: one way of our own for both the pull and the tap.

**Done when** the owner has flicked, pulled halfway, pulled all the way, tapped, and come back, on their phone.

## Then: a start you move lands on the exact cut

From the owner, 2026-12-23: they try to be exact about where a step starts, but can't hit the frame a shot begins on. Salt can.

- **Want:** let go of a step's start near a shot change, and it settles on that exact frame, with a light tap you can feel. Near is about
  half a second. With no cut that close, it stays where you put it.
- Never fight the person: if they move it a little right after it settled, it stays exactly where they put it.
- The finding is there already: `tighten` with `withPictures`, as `exact-cuts.ts` uses after the split. That file is the backend
  builder's, but you may add an export to it. It runs on the phone, so it should feel instant; if it takes a moment, settle late rather
  than hold up the finger.
- **Done when** the owner drags a start roughly to a cut and it lands on it.

## 1. Notifications

- **The owner approved the mock on 2026-12-23:** https://claude.ai/artifact/LqJHfHU6HavntBWCoVWEF4 (`prototypes/notifications/`). Build it like that: the
  bell on Home beside Search, the list, the switches, the question in the drawer after a follow, and Reply on comments.
- Never ask twice: `lib/notices.ts` already asks for cook timers.
- Waiting for the types and sample data (top of `docs/tasks/backend.md`). Don't ship the question before the server can send:
  it would promise something that doesn't happen.
