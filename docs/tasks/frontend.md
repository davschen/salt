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

## Next: the page after cooking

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
2. **Share a clip** (after publishing): a sheet that offers 15 seconds of the finished dish or a step, upright, ending on "Full recipe on salt", to save to the camera roll or share. No link in it until salt has a website.
3. **Creators to follow** in Search before you type anything: picture, name, how many recipes, Follow.
4. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
