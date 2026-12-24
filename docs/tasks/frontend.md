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

## Later: a creator's payouts, inside salt

Waits for the backend ("payouts without leaving salt"). Creators won't have a login at Stripe any more, so once payouts are set up, Earnings shows what has been paid out
and when, and lets them change their bank: Stripe's `ConnectPayouts` in our look, from one row in Earnings ("Payouts", with the next one's date and amount if there is one).
