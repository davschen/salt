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

- **Cook mode's Overview: the video stays at the top** while the page scrolls over it, the same as a new recipe's Overview (owner, 2026-12-24: "should add the video sticky to top thing just like upload").
- **A step plays twice, then stops** (owner: "let's pause on third play instead of muting. That does the same trick"). In `steps.tsx`, where the sound now goes off after two plays: pause at the step's first frame, the play button on it. A tap
  plays it twice more. The sound stays as you left it, so what kept track of that muting goes.
- **The time stays on every step's video**, "0:04 / 0:12" at the bottom left, timed or not, and "Reference from video" goes with it. **Skip timer goes** (owner: "skip timer shouldn't replace the timestamp"; once there's a schedule "we
  shouldn't let them skip"). My guess, one rule for all: you start the timer, and there's Finish early for food that's done sooner.
- **The page while the phone gets your video** (`PreparingSkeleton`): the shape of the page that comes next, the one that asks for your recipe (`Place` "asking": the video's place, the paste box, the buttons), in `Skeleton` blocks that shimmer.
  No bar, no words on it (a screen reader still hears "Preparing your video"). When the video is there it takes its block's place without a jump.
- **Choosing from the iPhone's own picker is slow because we ask for it:** `videoExportPreset: H264_1920x1080` (`browse` in `camera-roll-screen.tsx`) has the phone convert the whole video first. The gallery copies the file as it is. Do the same:
  `Passthrough` and `preferredAssetRepresentationMode: Current`. Better still, with an `assetId` and access to the library, take the gallery's road (`videoFile`). Log how long each takes, both ways (`client_logs`, area `gallery`), and try a long 4K
  one from iCloud: bigger files take longer to send, but that happens while you write.

## Now: the Continue bar opens into cook mode

The rest of "what floats at the bottom is one stack" is done. Left: iOS's zoom from the bar (`ZOOMS` in `cook/continue-bar.tsx`), being tried on the simulator (`try/float`, results on `ci/float`).

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
