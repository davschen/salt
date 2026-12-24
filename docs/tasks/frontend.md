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

- **First of all: the app crashes when you close a video right after flipping fast** (owner, 2026-12-24, 16:54 Chicago, build ea7bafa: "scrolling up really fast through a bunch of full screen videos and then dismissing the last one crashed the app"). His log has 8 flips in
  about ten seconds, the last six in a row, and the feed gone a second after the last one. Found by reading, not proven yet:
  - The layer hears which video you're on only from `settle` (`recipe-feed.tsx`: 300 ms of quiet in a row of flips, or 800). Until then `at`, `picture` and `video` in `recipe-layer.tsx` are the video where the feed last stood still.
  - That one's page is unmounted two or three flips on (`isMounted`), which releases its player (`useVideoPlayer`). The layer still holds it, in `video.player` and in the `Video` that flies.
  - Close before it settles and `leaving` does `own.currentTime = video.player.currentTime`. Reading a released player throws (`SharedObject.native`: `NotFoundException`), nobody catches it, and the app ends.
  What it should do:
  - **What you see is what flies home.** Taking the video in your hand, or ‹, settles the feed first: `at`, the picture, the title and the player are the ones of the page on screen. If Home hasn't got to its picture yet, it fades and shrinks as it does now (`placed` false).
  - **Never hold a player whose page is gone.** When that page goes, the layer lets go of its player too (its poster stands in). Look for the same wherever a player is kept from another view: `borrow` in `use-clip.ts`, `playerIn`, `startAt`.
  - If a player can't be read, the video still goes home; that's worth a line in the log, not a crash.
  - Leave a trace for next time: `underWay('closing a video, after N flips')` when it leaves, `allDone()` once it's landed. Look in `client_logs`, area `crash`, for what his phone says about this one: it's sent when he next opens the app, and if it isn't an error about a released
    object, the cause is another one.
  Test: a player that throws once it's released; flip eight pages within a second each, close before the feed is quiet, by hand and with ‹; the same from the first video and after going back up. Then the same on the simulator if there's a build.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
