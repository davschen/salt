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

- **The Continue bar does nothing when it's about something planned** (owner, 2026-12-25 09:33: "tap on cook mode bar doesn't work anymore"). His Beef Wellington is planned for lunch at 12:30, so its
  start is 10:00 and from 9:00 the bar says "Start by 10:00 AM" (worked out with `planFor` on his recipe). He hasn't begun it, so `aimCook` finds no cook, says false, and the tap is dropped
  (`preventDefault` in `continue-bar.tsx`). The new bar has it too: `if (!aimCook(...)) return` in `useOpenCook`. And the phone's "Time to start" notification goes the same way (`notices.tsx`).
  - Something planned and not begun opens cook mode as the calendar does (`router.push('/cook/<id>')`): its Overview, with the button to start. Nothing is begun or marked by the tap.
  - A notification about a cook that's over since still does nothing, as now.
  - Tests: the bar and the notification, each with a start and no cook.
- **Home's sound button only changes its icon** (owner, 2026-12-25 09:34: after watching one in full screen, turning the sound on at Home gives none). `CardMedia` sets `p.muted = true` when it makes its
  player and never hears about the setting (`useMuted('browsing')` stops at the icon), so by the code it has never worked, full screen or not. `use-clip` also gives a lent player back silent.
  - The card's player follows the setting, also when it comes back from the full screen. Turned on: you hear it at once, from where the video is. Coming back from the full screen changes nothing: Home is as you had it.
  - Only one card is ever heard: the one that shows most. The others play silent.
  - Home isn't told when it's not in front (`active` only asks what's scrolled into view), which nobody heard so far. With sound: silent under another tab, a page on top, an open recipe and cook mode.
  - A test that the player itself isn't muted after the tap; the one there only looks at the icon. Hear it on the simulator if that can be done, else the owner does.
- These two don't wait for the simulator: if the freeze isn't through yet, they go out first, by themselves.
- **It doesn't crash, it freezes, and it still does** (owner, 2026-12-25 08:49, with 6054958). So it's not the player: our guess was wrong. Opening and closing cook mode fast leaves the app stuck.
  Closing late enough is fine, which looked like "once the video plays" and may only be time.
  - Likely, read in the code and not seen: react-native-screens' `setModalViewControllers` (`ios/RNSScreenStack.mm`). It sets `_updatingModals = YES` and only lets go of it at the end of a transition. With the
    next one asked for while the last is going, it can leave without that: `if (previous.beingDismissed) return;`, a `transitionCoordinator` that's nil, or a zoom that was interrupted and never says it's
    done. From then on every change is only noted: JS thinks cook mode is open and iOS doesn't, or the other way round. Nothing in the logs, no crash report, as we saw.
  - So the next task, cook mode's own motion, is also the fix, if cook mode no longer comes and goes through a native modal transition: best guess a layer at the root, as the recipe player is
    (`RecipeLayers`), or at least a screen without any animation of iOS's that's only popped once our flight has landed. Tapped on its way, it turns round, as the Overview does.
  - See it first on the simulator with the old one: open and close 0.1, 0.2 and 0.3 s apart, then tap something and see whether it answers. `try/float10` looked for a crash, so read it again for this.
  - Done when 50 times fast leaves Home answering, from the bar, a recipe and the calendar.
  - The player change of 6054958 comes out again, unless the simulator shows it does something: it was for the wrong cause, and it makes a video wait.
- **Then: cook mode opens and closes with our own motion, a touch slower and easing out more; and no white round Home** (owner, 2026-12-25 08:10, with a recording of closing into the Continue bar).
  - The white: iOS's zoom (`Link.AppleZoom` in `continue-bar.tsx`) makes Home a little smaller meanwhile, by about 3% on each side, and behind Home is the window, white in Expo Go in both modes.
    `SystemUI.setBackgroundColorAsync` doesn't reach that one. Our color on the root view wouldn't help: that view is what shrinks.
  - The speed: iOS's zoom has no time or curve to set, as far as the planner knows (its options are the dimming, the place it goes to and the swipe). In the recording it takes 0.32 s.
  - So, best guess: cook mode grows out of the bar and goes back into it with our own flight, as the Overview does with its button (`GrownPage`, `lib/flight.ts`), over a Home that stays where it is
    at its full size. **500 ms both ways, `Easing.bezier(0.25, 1, 0.5, 1)`**; only for cook mode, the other flights keep theirs. The dark page fades into the bar's own colors over the last part.
    The rule in `flight.ts` stands: nothing in it changes size.
  - **The bar's border comes in round the whole shape** (owner, 08:12). Now it's there from the start at the bar's own small size: a line across the shrinking card, under "Step 1 of 4". So the border
    is on what shrinks, its outer edge, and fades in over the last part (best guess: the last 40%) until it is the bar's own. Opening, the other way round: it fades out as the card grows.
    The bar's words and icon come and go with it.
  - Opened from a recipe, the calendar or a notification there's no bar to come out of: it slides up and down with the same time and curve.
  - Still closes only with its X: no drag, swipe or pinch. Reduce Motion: a fade.
  - The step's picture stays till the page is gone: in the recording the video goes blank at the tap, before anything moves. Home's card is a gray box until 0.1 s after the page has landed:
    its still should be there from the start. And two frames are lost right as it starts (75 ms): what's heavy waits until it has landed.
  - Keep `SystemUI`'s line only if something still shows the window (a tall sheet?). See it in Expo Go on the simulator, light and dark, and film it. Goes out after the crash fix, by itself.

- **Tapping a step in cook mode's Overview only shows it** (owner, 2026-12-25 08:58). Now it makes it your step, also before you've started.
  - Before you start: nothing happens. The rows aren't buttons then: no pressed look, no tap you feel, plain text for VoiceOver. Only the button at the bottom starts. What unrolls (ingredients, parts) still does.
  - Once cooking: it takes you there to look, as the arrows do (`looks` in `steps.tsx`): your place, what's done and the timers stay, the Overview's dot too, and the big button says "Back to step 5" or
    "Back to timer". Your own step: just there, as now. Also when the steps aren't there yet behind the Overview (`goTo` keeps the step today, `opensOn` doesn't).
  - A row in the Timers sheet, a notification and the Continue bar stay as they are.
  - `cook.test.tsx` has one that says the opposite ("goes to a tapped step and comes back to it").
- **Finished steps in the Overview are dimmed, with the check on their picture** (owner, 2026-12-25 09:00; `prototypes/cook-schedule/done-steps.html`, on the right). Goes out with the one above.
  - A cream circle filled (24, `action`) with a dark check in it (14), in the middle of the step's picture. The picture is under our background's color at 55%. No check at the right any more: the words
    get that room.
  - Its name and words are `text-subtle`; a part that's done, its name and "Done" too. What's next and where you are stay as bright as now.
  - In the timeline and in the plain list (its picture is bigger: the same circle). VoiceOver still says ", done".
  - **The timeline has the plain list's highlight too** (owner, 09:04): the row you're on is on `secondary`, from edge to edge of the screen, behind the line, its dot and the step. The dot stays, and
    what it stands on (`bg-background` in `Mark`) takes the band's color. The row where the dot is, so also a rest you're in, with its ring. Not before you start.
- **Search needs a loading state** (owner, 2026-12-25 08:54). Now it's blank while it loads: before you type, and again after every letter, as each one is a new question. After the freeze.
  - Before you type: the word "Creators" and three rows of `Skeleton` in the list's own shape (the round picture, two lines, the button's pill). While you type, nothing found yet: "Recipes" and four rows
    (the picture at its size, two lines). As the notifications page does it.
  - The next letter keeps what's there until the new results are in (`keepPreviousData`), and it asks 0.2 s after the last letter, not at every one. So the gray rows come once, not between letters.
  - "Nothing for ..." only once the answer to exactly those words is in. When it fails: "Couldn't search. Check your connection." and a Try again; now that also says "Nothing for ...".
  - `useSearch` is in `src/data/hooks.ts`: yours to change for this one.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
