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

Nothing else yet.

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

## Later: a creator's payouts, inside salt

Waits for the backend ("payouts without leaving salt"). Creators won't have a login at Stripe any more, so once payouts are set up, Earnings shows what has been paid out
and when, and lets them change their bank: Stripe's `ConnectPayouts` in our look, from one row in Earnings ("Payouts", with the next one's date and amount if there is one).
