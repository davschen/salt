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

## Next: Stripe's sign-up inside salt

(Backend, 2026-12-23) `payoutSession()` in `@/data` gives `{ secret, key }`, a new secret each time it's asked, or null: then `setUpPayouts()`
opens Stripe's page. It's null until the owner adds `STRIPE_PUBLISHABLE_KEY` in Supabase. After the sign-up closes, `setUpPayouts()`'s GET says
whether they're ready. A legal name isn't filled in: a creator's name here often isn't one.

The owner disliked Stripe's page on their phone (2026-12-23). Show Stripe's embedded sign-up in our app instead: `ConnectAccountOnboarding`
from `@stripe/stripe-react-native` (with `react-native-webview`; `npx expo install` picks the versions, and Expo Go has both).
Docs: https://docs.stripe.com/connect/get-started-connect-embedded-components?platform=react-native

- **Want:** from Set up payouts (Earnings, and the sheet on a new recipe) to done without leaving salt, looking like salt: our colours in light
  and dark, Inter for text, our corner sizes, pill buttons (its `appearance` and `customFonts`).
- Before it opens, one short screen of ours: what you'll need (name, address, date of birth, last four of your SSN, a bank account),
  that it takes a few minutes, and that Stripe keeps the details, not salt.
- When it closes, ask the server whether it's ready, and say so or what's still missing.
- One thing can't be ours: Stripe checks who you are in a small window of its own, with our name, icon and colour.
- If it doesn't load, open Stripe's page as now.
- Waiting for `payoutSession()` (`docs/tasks/backend.md`). Sandbox only.
- **Done when** the owner has gone through it once with Stripe's test details. If it still looks bad to them, that's worth knowing before
  building anything else.

