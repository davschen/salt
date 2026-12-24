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

- **Cook mode's Overview: more room above the title** (`features/cook/overview.tsx`). The owner: "Add more top padding above the words. Whatever the end result is should match with the other overview page." So `pt-6`
  under the video, as New recipe's Overview has (it's `pt-4` now). Measured on their phone: 12 points to the capitals now, 20 after, the same as at the sides. Once you've started and there's no video on top,
  the title stays where it is. Nothing else moves.

## Next: the title flies too

The owner, 2026-12-23: by "animate the text from the origin point any time there's that animation" they meant this: **the title under the picture on Home flies up and
becomes the player's title,** and flies back under the picture when you close it. Everywhere the title stands by the picture it opens from (Home, a creator's page, Profile, Search,
the calendar, notifications). The planner read it as "all the words grow with the video", which you built; that stays for what has no place of its own on the page.

- **One title, not two.** It moves in the same time and curve as the video, from its exact place and size on the page to its exact place and size in the player. Its colour changes on the way
  (dark on cream to light on video). Where it stood on the page is empty until it's back, as the picture leaves its dark square.
- The two often break into lines differently and have other sizes, even other fonts (the calendar, notifications). My guess: both texts at the same moving place and
  scale, one fading into the other early on the way, never letters stretched. In the player it sits lower than the button above it: nothing may jump when the real title takes over.
- In your hand it stays on the video with the other words. Let go and it leaves the video for its place under the picture.
- Swiped on to another video: to that one's title, when its card is on the page. No title by the picture: as now.
- Transforms and opacity only, and nothing native in what moves (`recipe-layer.tsx`: the page stays put, a copy flies; the app hung twice on 2026-12-23).
- Reduce Motion: a fade.

## Next: the schedule says three things

The owner, 2026-12-24, on "When should it be ready?" with a clock time for all 11 steps of a duck: "This is just ridiculously granular. All the user has to know is maybe the total rest time and total
cook time, with a recommended start-by time so they can get it done on time."

- **The days stay as they are** (owner: "good is the date selector"). **The meal tabs and "Ready at − 7:20 PM +" go** ("bad is the meal/ready-by time selection UI: too crowded, not visually appealing"). My guess: one row of
  times in the same chips as the days, right under them: AM or PM small on top, "7:30" under it, every half hour, scrolled so the chosen one is in the middle. A time it can't be ready by is dimmed as a day is, and tapping
  it offers the earliest that works, as now. It starts on the calendar's time, else 7:00 PM. Ready times are on the half hour from now on; the meal, where the calendar needs it, comes from the time (`nearestMeal`).
- **The list of moments goes too.** In its place, in the look of Earnings' numbers (`stat` over a caption): **Start by** on its own and biggest ("Fri 10:15 PM"), under it **Cooking** ("1 h 5 min") and **Resting**
  ("1 day 12 h") side by side with the thin line between them. Set schedule stays, and "It can't be ready by then".
- Now it all fits on one screen: nothing scrolls, so the title is never cut off under the back button (it was in the owner's screenshot).
- Start by is the plan's first moment, rounded down to a quarter of an hour. The sums in `schedule.ts` stay as they are (quiet hours too): only what we say about them changes.
- Resting is every wait where nothing cooks (rest, rise, proof, chill, marinate, soak, dry, cool, freeze, sit). Cooking is the rest: the work and what's on the heat. Rounded to 5 minutes, and to half hours
  above 3 hours. One of them is nothing: leave its line out.
- **Nobody moves a moment by hand any more:** `pins` and the nudges per moment go, from the store and the sums too.
- **The same everywhere else:** no times next to the steps in Overview ("Step 5 · Sat 7:09 AM"). On the calendar, a day before the one it's planned for says one thing per recipe: "Start Peking duck by 10:15 PM",
  not each bit of work. One reminder from the phone, at the start. After that cook mode's own timers say when a rest is over, also the next morning.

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
