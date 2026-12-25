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

- **First: opening and closing cook mode fast ends the app** (owner, 2026-12-25 08:03, build 7fd86d0). His words: once the video loads and starts playing, no crash; closed before that, a crash. The
  phone logged nothing at all, not even in `crash`, so it's probably native. Likely, not proven: expo-video lets go of a player that's still starting. Three days old and open at Expo, on SDK 58,
  the same picture: github.com/expo/expo/issues/55909 (several HLS players starting, released and made again; `videoTrackChange` in `VideoPlayer.safeEmit`).
  - See it first: a `try/` branch on the simulator, a recipe with an intro, cook mode opened and closed 20 times, about 0.3 s each. Take the crash report off the machine
    (`~/Library/Logs/DiagnosticReports/*.ips`) and put the thread that crashed in the handoff. Also once with a cook under way, which makes two players at once (`steps.tsx`).
  - Fix, best guess, in one place for every video (`useClip`, so also `lib/recipe-hero.tsx`): never let go of a player while it's starting. (1) Make it only once the page has been there for 0.4 s;
    until then the still shows, as it does now. (2) Closed while it's still loading: pause and mute it, and release it when it says `readyToPlay` or `error`, or after 10 s. `useVideoPlayer` releases by
    itself, so this needs `createVideoPlayer` and our own release.
  - On the way: `useFreshLinks` (`lib/fresh-links.ts`) still reads and sets its player without `withPlayer`.
  - Done when 50 times fast is fine on the simulator, also with the recipe player and Home's cards. Publish it by itself.
- **Behind the app it's still white, in light and in dark** (owner, 2026-12-25). `SystemUI.setBackgroundColorAsync` colors the window that expo-system-ui finds; in Expo Go that may not be the one you
  see, and he only uses Expo Go. Check in Expo Go on the simulator, not in our own build: what `getBackgroundColorAsync` says after setting it, and what color shows round Home behind a tall
  sheet. Best guess: our `background` on the root view too (`GestureHandlerRootView` has none), and `backgroundColor` in `app.json` for Expo Go. If only a real build can do it, say so and leave it: the
  planner tells the owner. The planner has asked him where he sees it.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
