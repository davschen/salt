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

Nothing else yet.

## Next after that: pick your own thumbnail

**Approved** (the owner, 2026-12-24, 01:55: "Sure, build it"), so before the page after cooking.

The owner, 2026-12-24: "At the end of the day we should let the user pick their own thumbnail. We can add that in the header's overview section as 'Thumbnail.' Tapping on it allows them to scrub through the video to find a thumbnail, but
also shows our recommendation(s) for quick options." Drawn: `prototypes/thumbnail/index.html` (tap the row; `?page=pick`, `&theme`, `&shot`). Backend has the picks and the saving ("the owner's own thumbnail" in its file).

- **The row:** "Thumbnail", the first of the quiet rows under the description in New recipe, with the one it has now small at the right (32 by 40) and an arrow. While Salt is still choosing: a `Skeleton` in its place; the row works already.
- **The page:** the picture big, in 4:5 as Home shows it, so what gets cut off is plain to see. Under it the row **"Use suggested thumbnail"** with our `Toggle` (the owner, on the first drawing: "Add a setting row above saying 'use
  suggested thumbnail', and if it's on we show the suggestions, and if not we show the film strip"), and below that one of the two, never both:
  - **On** (how it starts): Salt's picks, up to four across the width, the best first and chosen.
  - **Off:** a strip of the whole video with a frame to drag along it, starting at the moment you were on. The big picture follows the finger; use what the step screen has for that (`cut-strip`, `useClip`'s `scrub`), rough while
    moving, exact on letting go. On again brings back the pick you had.
  - The row has a `subtle` line above and below it, 20 in at both sides, 16 from the picture and 16 from what's under it. The strip is exactly as tall as Salt's picks, and its frame as big as one of them (a quarter of the width, 4:5),
    so on and off look like one thing (the owner, 01:54).
  - They fade into each other in the same room, so nothing below or above moves (`&own` shows off). It opens the way you left it for this recipe. "Use this one" goes back.
  - No picks (Salt failed, or an old recipe): off, and the row isn't there. Still choosing: on, with four `Skeleton`s.
- Also from Edit on a posted recipe. A video that was deleted from the phone meanwhile scrubs its online copy.
- My guesses: up to four picks, no picture from the library (it's always a moment of the video).

## Then: the page after cooking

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
