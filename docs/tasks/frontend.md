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

- **Switches sit too high in their rows** (owner's screenshot of notification settings, 2026-12-23). React Native gives its own `Switch`
  `alignSelf: 'flex-start'`, which beats the row's `items-center`. Fix it once in `toggle.tsx` (`style={{ alignSelf: 'center' }}`), and
  look at the other places it's used: serves and email on the new recipe, Emails, the follow drawer.
- **No last line with a single word or sign on it** (same screenshot: "(⋯)." alone). Shorten that note to one line: "To mute one person,
  use ⋯ on their page." And for all text: `lineBreakStrategyIOS="push-out"` and Android's `textBreakStrategy="balanced"` in our `Text`, so
  it doesn't come back elsewhere. Check that nothing important wraps worse.
- **Black corners behind the player as you pull it back to Home** (owner's screenshot, 2026-12-23). Each tab's page is a rounded card on
  a dark fill (`sceneStyle` and `CORNER` in `swipe-tabs.tsx`), meant for the gap when you swipe between tabs. At rest the phone's own
  corners hide it, but iOS shrinks the whole of Home behind the player, and the dark shows. Show the dark only while a swipe between tabs
  is under way: page colour at rest, dark as soon as `position` leaves a whole number. Look at every way back that shrinks the page behind
  it, in light and dark.
- **After the upload reaches 100%, the post looks like any other,** playing from the phone's own copy, while Mux still gets it ready (about
  a minute). No more gray box after publishing. The backend builder keeps it in `usePendingUploads` until it's ready (small fixes in
  `docs/tasks/backend.md`); the card is yours. If a video's links fail anywhere else, ask for them again once or twice instead of leaving
  the gray box.
- **Preview and Publish come back gradually once the keyboard is gone** (owner, 2026-12-23). Today they pop in. Fade and rise in about a
  quarter of a second, after the keyboard has fully left; leaving may be quicker. Keep them mounted, lying over the end of the list
  with that much room below its last line, so the list never changes height and nothing jumps.

## Next: the pull bounces, and the preview can be dragged back

New-recipe screen, the owner, 2026-12-23, after trying the first version. "Kind of tricky. If not, we compromise."

**Want**
- **Scrolling feels like iOS again:** momentum, and a bounce at the top. A flick up from lower down bounces and settles. During the bounce
  the video stays pinned to the top of the phone and stretches to fill, so there's never a gap.
- **Only a pull that starts with the list at its top opens the preview.** A drag that began lower down and runs past the top just
  bounces, also without lifting the finger.
- **In the preview the ✕ becomes a chevron left,** and turns back into the ✕ on the way out.
- **Drag right in the preview:** the video comes loose, follows the finger and gets smaller. Behind it is the recipe page, in place, with
  a dark square where the video goes. Let go and the video glides from wherever it is back into that square. A tiny, slow
  drag goes back to the full screen instead.
- The swipe down, the tap and the Preview button stay as they are. The video never stops playing.

**How I'd do it** (yours to improve). `NewVideo` is one view that only scales, inside the list, with the preview's words on a see-through
screen above it. Keep that.

1. **Let iOS do the pull.** Turn `bounces` back on and drop our own pan on iOS: two things moving one list is why the momentum went. The
   overscroll is the pull. With a Reanimated scroll handler (all on the UI thread; `title-to-header.ts` moves over to it too):
   - `onBeginDrag`: remember whether the offset was at the top. The JS listener that sets `atTop` now can be late.
   - `onScroll`: below 0, the video takes back the overscroll, so its top stays put, and grows by it: `stretch = -offset / travel`.
   - `onEndDrag`: began at the top and pulled past about 90 pt, or fast? Open, starting from the size it has now.
   - The list springs back by itself while the video opens. Use `max(stretch, opening)` as the size, and move the page by what the
     overscroll isn't already giving (`size * travel - overscroll`). Then nothing jumps as the finger lifts.
   - Android doesn't bounce: keep today's pan there.
2. **Two values instead of `grown` alone:** the video's size, and how far the page is pushed down. They move together in a pull and a tap.
   For the drag right they part.
3. **The drag right** (a pan in `Over`, sideways only, not on the chapter bar):
   - As it starts, put the page and the bottom bar back in place at once. The video still covers the whole screen, so nobody sees it.
   - The video's layer has to be above the bottom bar by then. Raise the list as soon as the preview is open: also covered, also unseen.
   - While dragging, on top of the full-screen frame: move with the finger both ways, scale from 1 to about 0.55 with the distance, round
     the corners. The words go in the first few points.
   - On release, one spring for everything: the drag to 0, the scale to 1, the size to 0. It lands in the square by itself.
     Close the see-through screen only when it has landed.
   - Going back to the full screen: the same spring the other way, then push the page down again.
4. **The dark square** is a fill behind the video in its place in the list. It's always there, just covered.
5. **A tap when the list is scrolled a little:** the full-screen position doesn't count the scroll offset yet, so it would end up too
   high. Add it, on the way back too.

**Must hold:** transforms only, never a native video's width or height (it closed the app on the owner's phone). With Reduce Motion on, a
simple fade.

**If it fights you:** ship 1, 2 and the chevron first. The compromise for the drag right is the video shrinking straight into its place as
the finger moves, without floating. Tell the owner which one it is.

**Done when** the owner has flicked to the top from far down, pulled from the top, and dragged right slowly, fast, and halfway.

## Then: hold the video, as on Instagram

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
