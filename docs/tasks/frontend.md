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

- **Thumbnail: hold still for finer picking.** The owner, 2026-12-24: "If my thumb has been held near the same spot for at least 1 second, the film strip should expand and allow for more fine grain control between
  individual frames." So: a second within about 6 points of the same place, still touching: a tick (`haptic('select')`) and the strip opens up round that moment to about 2 seconds of video across its width, the moment staying under the
  thumb. From there moving goes frame by frame, with a tick for each. Near an edge it slides on. Letting go keeps the moment and the strip closes again. The step screen's `cut-strip` already stretches for precision: the same way, so both
  feel alike. Reduce Motion: a fade.

## Pick your own thumbnail: it's on

The backend's half is in, with your names, and the row shows for everyone. `coverPicks` stays `undefined` until Salt has looked (a few seconds after the steps are done), so "choosing" now lasts till then, and is over when the split failed.
Look at it with a real video if you can; the owner is asked to try it.

## Next: what floats at the bottom is one stack

The owner, 2026-12-24, about the "Step 3 of 7" bar: "This needs a drop shadow. And there needs to be a stack hierarchy: smaller toasts should present on the same layer but above these. Temporary toasts should always be dismissible
with a drag, and should always animate in/out. They should share the same bg color, border color, shadow. And the gap between it and the elements in the stack should be consistent. This step banner in particular needs to animate into the
cook mode page."

Today there are three, each on its own: `ContinueBar`, `ToastHost` and the calendar's `LockedBar`, with their own places, shadows and ways in and out.

1. **One stack at the root**, 20 in from the sides. From the tab bar up: the bar (Continue cooking, or the calendar's Subscribe bar, never both), then the toast. 12 between the tab bar, the bar and the toast, always; without a bar the
   toast sits 12 over the tab bar, and on a page without tabs 12 over that page's own buttons or the safe area. When the bar comes or goes under a toast, the toast slides to its new place. One toast at a time: a new one takes the old
   one's place, which leaves first.
2. **One look**: `surface`, `border-surface-subtle`, one shadow. The bar keeps radius lg and a toast stays a pill. The shadow the owner misses may not draw at all on a phone (`LockedBar` reads `--shadow-float` by hand, the others use
   the class; and in dark mode the token is empty): look on the simulator. My guess for the token: a tight one and a wide one, `0 2px 6px` at 10% and `0 12px 32px` at 20% of the same brown; in dark, black at 40% and 50%. A timer still
   colours the bar in its last minute.
3. **In and out, always**: up from 24 below while it fades in, on a soft spring, and back the same way: when its time is up, when it's dragged, when its button is tapped, when another takes its place, and when the Continue bar is no
   longer needed (now it just vanishes). Reduce Motion: only the fade.
4. **Drag a toast away**, down or to either side: it follows the finger; past 24 points or with a flick it goes on that way and out, else it springs back. Its time stops while it's held. The Subscribe bar too. The Continue bar isn't
   temporary: it doesn't drag away.
5. **The Continue bar opens into cook mode**: it grows from its place and its corners into the whole page while its words fade into the page's, and closing goes back into the bar, also when you drag the page down. As Music's small player
   does. Try iOS's own zoom (`Link.AppleZoom` in Expo Router) first, it's the least code and you can drag it back; the bar is outside the stack, so check that it finds it. If not, `flight.ts` does this for recipes. From anywhere else
   cook mode opens as it does now.

My guesses, for the owner to change: 12 between everything, one toast at a time, the shadow's strength, 24 points to let go. Put the numbers in `docs/design-system.md` (Toast, ContinueBar, shadows). This needs the simulator: the shadow, the
drag and the growing only show there.

## Then: the page after cooking

**From backend, ready** (sample data too): **`useMade(recipe.id)`** gives `data: Made[]`: yours first, then everyone else's, each newest first, with `fetchNextPage`. One still going up is in there from the phone (`sending`: no Delete yet).
**`postCook(recipeId, uri?)`** (`@/lib/post-cook`) is Post and Skip: call it and close the page. It makes the photo smaller, sends it, and toasts with Try again; cook mode uses it already. **`useRemovePhoto()`** takes a `Made`'s `id`: yours, or
any on your own recipe. Report: kind `photo` with that `id` in the flow you have. Every cook counts now, and "12 cooked it" is people. `useCooks` still says only whether someone has a photo: take the pictures from `useMade`.
The words for reporting a photo (`reasons.ts`) are my guess.

The owner, 2026-12-24, on "Nice. Add a photo of what you made?": "This page is not good. I want it to show some history of photos compared to the original creator's thumbnail. If there are none, the user should get prompted to post the
first one." They chose **`prototypes/finish/index.html?idea=a`** (`&state=has` or `none`, `&shot`), and yes: all of someone's photos show if they cook it more than once. Match it, in tokens; b and c can go from the file. Backend makes the
photos real (its "keep the photos of what people made"); start on sample data.

- **The original stays on the left:** the recipe's own thumbnail, with its creator. **Beside it a row that slides**, one card at a time: first the empty place for yours, then your own earlier ones ("Yours, 3 weeks ago"), then everybody else's,
  newest first, with name and when. The small pictures under it do the same with a tap.
- **None yet:** "Be the first to show yours", the empty place, and one line under it. No small pictures.
- **Add your photo** (also a tap on the empty place): iPhone's own choice between taking one and the library. It lands in the empty place right away, next to the original: that's the moment this page is for. The buttons are then "Post" and
  "Change photo". Post closes the page; it goes up in the background.
- **Skip** still counts as cooked. "Back to steps" is the round arrow at the top left, as on the other pages.
- Press and hold a photo: Report, or Delete when it's yours (or on your own recipe).
- "Who cooked it" on Home shows the real photos too, and "Sample people." goes there.
- My guesses, to look at once it's on the phone: the order in the row, and the words.

## Then: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. **Where subscribers came from** (Earnings): the five recipes that brought the most new subscribers this month, each with its number, and a third number on top, "Cancelled", next to This month.
   **From backend, ready** (sample data too): `useGrowth()` gives `joined`, `cancelled` and `recipes` (up to five: `id`, `title`, `poster`, `joined`), all since the 1st. `joined` can be more than the recipes add up to: the rest came from your page.
   Opening Subscribe from a recipe takes `?recipe=<id>` along (player, Home, calendar do).
2. **Share a clip** (after publishing): a sheet that offers 15 seconds of the finished dish or a step, upright, ending on "Full recipe on salt", to save to the camera roll or share. No link in it until salt has a website.
3. **Creators to follow** in Search before you type anything: picture, name, how many recipes, Follow.
4. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
