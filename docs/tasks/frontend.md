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


(From the backend, 2026-12-24) **Payouts without a Stripe login.** The sign-up you built now goes straight into Stripe's form: nothing to
change there. New for you: a creator can't log in to Stripe any more, so Earnings needs a place for their payouts and their bank
account: `ConnectPayouts` from `@stripe/stripe-react-native`, with secrets from `payoutSession(true)`, once payouts are set up. And when
`payoutsMissing` isn't empty though they're set up, say so in Earnings and open the sign-up again. `payoutNeeds` news opens Earnings
(I added its line to your news screen; the words are yours to change).

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **Sheets that hug their content are balanced, top and bottom** (`Sheet` in `@/ui`, so all of them). The owner, on "Use your written steps too?": "Title too far from description, buttons too far from the bottom. I'm okay with
  some bottom padding, but it has to balance with the top."
  - **Bottom:** measured on their phone, the last button ends 81 points above the sheet's edge, while the title's letters start 37 under its top. The phone already keeps about 31 free below what we draw (the timer sheet shows the
    same), and we add `insets.bottom + 16` to that. So on an iPhone with a home indicator add only 6, which makes it 37 on both ends; on one without, 20. Android and the keyboard's own number stay as they are.
  - **Title to its line of text:** 4, as Monthly price and Set up payouts have it, not 12. So too in the sheets for guesses, following someone and "Thanks. We'll take a look." The room above the buttons stays 16.
  - **All of them** (the owner sent "4 amounts are guesses" too, with the same 81 points: "Can you fix for all our modals"). So also the tall ones (comments, who cooked it, a report): scrolled to the end, `insets.bottom + 24`
    comes on top of the phone's own room there as well. Go through every `<Sheet` once, in light and dark.
  - Put both in `docs/design-system.md`, so the next sheet is right by itself.
- **A timer says what goes on while it runs, not "X, then wait"** (`describeTiming` in `src/lib/timing.ts`, the timer sheet, cook mode). The owner, on "Rise, then wait 30 min": "Rise then wait makes no sense." The rising
  is the wait. "Then" only joined two things when there was something to do again, so:
  - Once: **"Rise 30 min"**, "Bake 25 min", "Chill 12 h".
  - The same thing several times: **"Fold every 45 min, 4 times"**, "Flip every 30 min, 2 times". With another wait at the end: "Fold every 45 min, 4 times, then 1 h".
  - Two waits that differ, one after the other (rounds 15 min and 1 h): **"Roast 15 min, then 1 h"**. It says "Roast, rest 15 min, 2 times, then 1 h" now, which is wrong.
  - The sheet follows the button, in its words and order: "What" (Rise) and "How long" (30 min); or "What" (Fold), "Every" (45 min), "Repeat" (4 times), and "Then" if there's one more. "Action" goes.
  - "Time to {verb}" only where it's something you do again ("Time to fold"). For a step done once: "Time for step 7".

## Next: cook mode with a smaller video, and full screen

The owner, 2026-12-24: "Shrink the video down by enough so that the whole description and 3-4 ingredients can show without scrolling. Then add a full screen button to the video player, and pressing it should transition
smoothly to full screen. Dragging down or clicking the shrink button on the full screen player should shrink it back to original size."

- **The size:** as wide as now, and as low as it takes for the step's name, five lines of words and four ingredients to fit above the buttons without scrolling (three on the smallest phones). The same for every step
  of a recipe, so nothing jumps when you go on. Cropped round its middle: full screen shows all of it. My guess; on the owner's phone that's roughly half the height it has now.
- **Full screen:** a button on the video, at the bottom right by the sound (salt's own, as the sound's is). The same video grows out of its place to the whole screen, playing on from the same moment and still looping its
  step. On it: the sound and a shrink button, nothing else. A ringing timer still shows, and tapping it goes back.
- **Back:** the shrink button, a drag down (in your hand, as everywhere: follows the finger, gets smaller, flies home), or Android's back. Corners as in the other flights: the phone's, then the card's.
- **The same code as the other videos** (`flight.ts`, `FlyingVideo`), with what the two hangs on 2026-12-23 taught: nothing in there changes size, and nothing native (pager, menu, sheet) is in what moves.
- While a step waits, its timer card and the small video in its corner stay as they are.
- Reduce Motion: a fade.

## Later: a creator's payouts, inside salt

Waits for the backend ("payouts without leaving salt"). Creators won't have a login at Stripe any more, so once payouts are set up, Earnings shows what has been paid out
and when, and lets them change their bank: Stripe's `ConnectPayouts` in our look, from one row in Earnings ("Payouts", with the next one's date and amount if there is one).
