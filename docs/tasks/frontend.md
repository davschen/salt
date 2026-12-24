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

## Next: one way in and out of a video

The owner, 2026-12-23: opening a recipe, from any page, should always feel like the preview opening from the new recipe's own video, and closing it
like closing the preview. Before, Home used iOS's zoom, and a creator's page, Profile, Search, the calendar and notifications
just push a page from the side.

**Go ahead: the owner tried it on Home and wants it on Profile next** ("add same animation to profile page", 2026-12-23). Do Profile first and publish it, then
the rest. The dark square a video leaves behind goes with it on every page: inside `OnVideo`, or it's the page's own cream in light mode and can't be seen (that
was so on Home; the planner fixed it in `recipe-card.tsx`).

**The words come out of the picture too, every time** (owner, 2026-12-23: "animate the text from the origin point any time there's that animation"). Now they only fade in, in
place, at the end, and vanish as soon as you drag. **Want:** title, step words and buttons are part of the video. They grow with it from its picture to where they
belong, stay on it in your hand, and shrink back into the picture with it. One thing moving, not a video and then text.
- My guess at how: the words' layer gets the frame's own movement (its scale is the frame's width over the screen's, held to the frame's bottom, never stretched, cropped
  by the frame's corners), and fades between about a sixth and two thirds of the way instead of the last bit: tiny text on a small picture is only noise. In your hand
  it moves and shrinks with `loose` and stays visible.
- In `flight.ts`, so the new recipe's preview, Home and every page after it get it at once. Transforms and opacity only.
- Trap: on the way out the player's words aren't drawn yet (`ready` in `recipe-layer.tsx`). They have to be there early without the video skipping a frame: only the first video's
  words, or a light copy that the real ones replace unseen.
- The chapter bar, ‹ and the status bar's shade may keep to the screen's edges and fade as now if they look odd on the move. Reduce Motion: a fade.

**Its corners: the iPhone's at the full screen, the picture's own at home** (owner, 2026-12-23: "dismissing the full video should start with iPhone corner radius and
eventually match destination corner radius"). Now `looseAt` starts at 0 and gets rounder as it shrinks, up to 28. **Want:** from the first moment of the drag it has the
phone's own corners, so it looks like the screen itself coming loose, and shrinks with them; on the way home they turn into the picture's (0 on Home, a tile's own elsewhere),
exactly there as it lands. Opening is the same backwards. Corners are iOS's smooth kind (`borderCurve: 'continuous'`).
- iOS doesn't tell an app the phone's radius without native code of our own (not in Expo Go). My guess: a small table by screen size in points, in `src/lib`: 375×667 and 414×736: 0;
  375×812: 40; 414×896: 41; 390×844: 47; 428×926: 53; 393×852 and 430×932: 55; 402×874 (the owner's), 420×912 and 440×956: 62; anything else with a home bar: 55; Android: 28.
  From memory, so check it on the owner's phone: too small shows a sliver of the page in the corners right as it starts.
- Trap: the frame is stretched (`scaleX` and `scaleY` differ), so a radius on it is an oval; at 62 you'd see it. Round something that isn't stretched. The frame may be a plain
  view with a real width and height: only the video itself must never be resized.

**Home does this now (2026-12-23). Left: a creator's page, Profile, Search, the calendar and notifications** (`usePicture` on the
picture and `openRecipe`; a layer can open over a parked one).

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

**Home first, on the owner's phone.** Then a creator's page, Profile, Search, the calendar and notifications, all at once. Reduce Motion: a fade.
**Done when** the owner opens and closes one from each and can't tell it from the preview.

## Later: a creator's payouts, inside salt

Waits for the backend ("payouts without leaving salt"). Creators won't have a login at Stripe any more, so once payouts are set up, Earnings shows what has been paid out
and when, and lets them change their bank: Stripe's `ConnectPayouts` in our look, from one row in Earnings ("Payouts", with the next one's date and amount if there is one).
