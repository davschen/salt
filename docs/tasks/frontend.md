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

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **A draft opened from Profile can be dragged back** (owner, 2026-12-23): iPhone's own swipe to the right takes you back to Profile, as on any page, and does what the ✕ does
  (saved, "Draft saved"). It's off now on purpose (`gestureEnabled: false` on `create` and `overview`). My guess: also for a posted recipe opened to edit, when nothing has
  changed; with changes the swipe stays off, so the ✕ can ask. A brand new recipe keeps only the ✕.
  - The draft has to be saved however you leave: on the page going away, not on the tap. A swipe you let go of halfway changes nothing.
  - It mustn't fight with the preview's drag to the right, moving a step, or the bar in a step's Adjust.

## Later: a creator's payouts, inside salt

Waits for the backend ("payouts without leaving salt"). Creators won't have a login at Stripe any more, so once payouts are set up, Earnings shows what has been paid out
and when, and lets them change their bank: Stripe's `ConnectPayouts` in our look, from one row in Earnings ("Payouts", with the next one's date and amount if there is one).
